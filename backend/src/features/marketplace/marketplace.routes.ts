import { Router } from 'express';
import mongoose, { type PipelineStage } from 'mongoose';
import { ZodError } from 'zod';
import { Product } from '../products/product.model.js';
import {
  catalogQuerySchema,
  featuredQuerySchema,
} from './marketplace.schemas.js';

export const marketplaceRouter = Router();

// Public catalog reads are safe to reuse briefly. Revalidation keeps inventory
// reasonably fresh while avoiding duplicate facet/search requests on navigation.
marketplaceRouter.use((_request, response, next) => {
  response.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
  next();
});

const escapeRegex = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const publicMatch = { available: true, stock: { $gt: 0 } };
const supplierStages: PipelineStage[] = [
  {
    $lookup: {
      from: 'users',
      localField: 'supplierId',
      foreignField: '_id',
      as: 'supplier',
      pipeline: [
        {
          $match: {
            role: 'supplier',
            accountStatus: 'active',
            onboardingComplete: true,
          },
        },
        { $project: { _id: 1 } },
      ],
    },
  },
  { $match: { 'supplier.0': { $exists: true } } },
];
const projection: PipelineStage = {
  $project: {
    supplier: 0,
    __v: 0,
    'images.publicId': 0,
  },
};
const addCatalogSlug: PipelineStage = {
  $addFields: {
    catalogSlug: { $concat: ['$slug', '-', { $toString: '$_id' }] },
  },
};
const invalid = (error: ZodError, response: import('express').Response) =>
  response.status(422).json({
    error: {
      code: 'INVALID_CATALOG_QUERY',
      message: 'Catalog query is invalid',
      fields: Object.fromEntries(
        error.issues.map((issue) => [issue.path.join('.'), issue.message]),
      ),
    },
  });
const handle = (
  error: unknown,
  response: import('express').Response,
  next: import('express').NextFunction,
) => (error instanceof ZodError ? invalid(error, response) : next(error));

marketplaceRouter.get('/featured', async (request, response, next) => {
  try {
    const { limit } = featuredQuerySchema.parse(request.query);
    const items = await Product.aggregate([
      { $match: publicMatch },
      ...supplierStages,
      { $sort: { updatedAt: -1, _id: 1 } },
      { $limit: limit },
      addCatalogSlug,
      projection,
    ]);
    response.json({ items });
  } catch (error) {
    handle(error, response, next);
  }
});

marketplaceRouter.get('/facets', async (_request, response, next) => {
  try {
    const [result] = await Product.aggregate([
      { $match: publicMatch },
      ...supplierStages,
      {
        $facet: {
          categories: [{ $sortByCount: '$category' }],
          fabrics: [{ $sortByCount: '$fabricType' }],
          colors: [{ $unwind: '$colors' }, { $sortByCount: '$colors' }],
          price: [
            {
              $group: {
                _id: null,
                min: { $min: '$price' },
                max: { $max: '$price' },
              },
            },
          ],
        },
      },
    ]);
    response.json({
      facets: {
        categories: result?.categories ?? [],
        fabrics: result?.fabrics ?? [],
        colors: result?.colors ?? [],
        price: result?.price[0] ?? { min: 0, max: 0 },
      },
    });
  } catch (error) {
    next(error);
  }
});

marketplaceRouter.get('/products', async (request, response, next) => {
  try {
    const query = catalogQuerySchema.parse(request.query);
    const match: Record<string, unknown> = { ...publicMatch };
    if (query.q) {
      const safe = new RegExp(escapeRegex(query.q), 'i');
      match.$or = [{ name: safe }, { description: safe }, { fabricType: safe }];
    }
    if (query.category) match.category = query.category;
    if (query.fabric) match.fabricType = query.fabric;
    if (query.color) match.colors = query.color;
    if (query.supplier)
      match.supplierId = new mongoose.Types.ObjectId(query.supplier);
    if (query.minPrice !== undefined || query.maxPrice !== undefined)
      match.price = {
        ...(query.minPrice !== undefined ? { $gte: query.minPrice } : {}),
        ...(query.maxPrice !== undefined ? { $lte: query.maxPrice } : {}),
      };
    const sort: Record<string, 1 | -1> =
      query.sort === 'newest'
        ? { createdAt: -1, _id: 1 }
        : query.sort === 'price-asc'
          ? { price: 1, _id: 1 }
          : query.sort === 'price-desc'
            ? { price: -1, _id: 1 }
            : query.sort === 'name'
              ? { name: 1, _id: 1 }
              : { updatedAt: -1, _id: 1 };
    const [result] = await Product.aggregate([
      { $match: match },
      ...supplierStages,
      {
        $facet: {
          items: [
            { $sort: sort },
            { $skip: (query.page - 1) * query.limit },
            { $limit: query.limit },
            addCatalogSlug,
            projection,
          ],
          count: [{ $count: 'total' }],
        },
      },
    ]);
    const total = result?.count[0]?.total ?? 0;
    response.json({
      items: result?.items ?? [],
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        pages: Math.ceil(total / query.limit),
      },
      query: { ...query, q: query.q ?? '' },
    });
  } catch (error) {
    handle(error, response, next);
  }
});

const productIdFromSlug = (slug: string) => slug.match(/([a-f\d]{24})$/i)?.[1];

marketplaceRouter.get(
  '/products/:slug/related',
  async (request, response, next) => {
    try {
      const id = productIdFromSlug(request.params.slug);
      if (!id)
        return response.status(404).json({
          error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' },
        });
      const [source] = await Product.aggregate([
        { $match: { _id: new mongoose.Types.ObjectId(id), ...publicMatch } },
        ...supplierStages,
        { $project: { category: 1, fabricType: 1 } },
      ]);
      if (!source)
        return response.status(404).json({
          error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' },
        });
      const items = await Product.aggregate([
        {
          $match: {
            ...publicMatch,
            _id: { $ne: source._id },
            $or: [
              { category: source.category },
              { fabricType: source.fabricType },
            ],
          },
        },
        ...supplierStages,
        { $sort: { updatedAt: -1, _id: 1 } },
        { $limit: 4 },
        addCatalogSlug,
        projection,
      ]);
      response.json({ items });
    } catch (error) {
      next(error);
    }
  },
);

marketplaceRouter.get('/products/:slug', async (request, response, next) => {
  try {
    const id = productIdFromSlug(request.params.slug);
    if (!id)
      return response.status(404).json({
        error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' },
      });
    const [product] = await Product.aggregate([
      { $match: { _id: new mongoose.Types.ObjectId(id), ...publicMatch } },
      ...supplierStages,
      addCatalogSlug,
      projection,
    ]);
    if (!product || product.catalogSlug !== request.params.slug)
      return response.status(404).json({
        error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' },
      });
    response.json({ product });
  } catch (error) {
    next(error);
  }
});
