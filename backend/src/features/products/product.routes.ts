import { extname } from 'node:path';
import { fileTypeFromBuffer } from 'file-type';
import { Router } from 'express';
import multer from 'multer';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { authenticate } from '../auth/auth.middleware.js';
import { Product } from './product.model.js';
import { requireOnboardedSupplier } from './product.middleware.js';
import {
  availabilitySchema,
  imageMetadataSchema,
  inventorySchema,
  productPatchSchema,
  productSchema,
} from './product.schemas.js';
import { getImageStorage } from './storage.js';

export const productRouter = Router();
productRouter.use(authenticate, requireOnboardedSupplier);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 5 },
  fileFilter: (_request, file, callback) =>
    callback(
      null,
      ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype),
    ),
});
const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 100);
const fieldErrors = (error: ZodError) =>
  Object.fromEntries(
    error.issues.map((issue) => [
      issue.path.join('.') || 'body',
      issue.message,
    ]),
  );
const handle = (
  error: unknown,
  response: import('express').Response,
  next: import('express').NextFunction,
) => {
  if (error instanceof ZodError)
    return response
      .status(422)
      .json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Please correct the highlighted fields',
          fields: fieldErrors(error),
        },
      });
  next(error);
};

productRouter.get('/', async (request, response, next) => {
  try {
    const page = Math.max(1, Number(request.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(request.query.limit) || 12));
    const allowedSort = new Set([
      'createdAt',
      'updatedAt',
      'name',
      'price',
      'stock',
    ]);
    const sortBy = allowedSort.has(String(request.query.sortBy))
      ? String(request.query.sortBy)
      : 'updatedAt';
    const order = request.query.order === 'asc' ? 1 : -1;
    const filter = { supplierId: request.auth!.userId };
    const [items, total] = await Promise.all([
      Product.find(filter)
        .sort({ [sortBy]: order })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Product.countDocuments(filter),
    ]);
    response.json({
      items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    next(error);
  }
});
productRouter.get('/dashboard', async (request, response, next) => {
  try {
    const supplierId = request.auth!.userId;
    const [summary] = await Product.aggregate([
      {
        $match: {
          supplierId: new mongoose.Types.ObjectId(supplierId),
        },
      },
      {
        $group: {
          _id: null,
          products: { $sum: 1 },
          totalStock: { $sum: '$stock' },
          availableProducts: { $sum: { $cond: ['$available', 1, 0] } },
          lowStock: { $sum: { $cond: [{ $lte: ['$stock', 10] }, 1, 0] } },
        },
      },
    ]);
    response.json({
      summary: summary ?? {
        products: 0,
        totalStock: 0,
        availableProducts: 0,
        lowStock: 0,
      },
    });
  } catch (error) {
    next(error);
  }
});
productRouter.post('/', async (request, response, next) => {
  try {
    const input = productSchema.parse(request.body);
    const product = await Product.create({
      ...input,
      supplierId: request.auth!.userId,
      slug: slugify(input.name),
    });
    response.status(201).json({ product });
  } catch (error) {
    if ((error as { code?: number }).code === 11000)
      return response
        .status(409)
        .json({
          error: {
            code: 'DUPLICATE_PRODUCT',
            message: 'A product with this name already exists',
          },
        });
    handle(error, response, next);
  }
});
productRouter.get('/:id', async (request, response, next) => {
  try {
    const product = await Product.findOne({
      _id: request.params.id,
      supplierId: request.auth!.userId,
    }).lean();
    if (!product)
      return response
        .status(404)
        .json({
          error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' },
        });
    response.json({ product });
  } catch (error) {
    next(error);
  }
});
productRouter.put('/:id', async (request, response, next) => {
  try {
    const input = productPatchSchema.parse(request.body);
    const update = {
      ...input,
      ...(input.name ? { slug: slugify(input.name) } : {}),
    };
    const product = await Product.findOneAndUpdate(
      { _id: request.params.id, supplierId: request.auth!.userId },
      { $set: update },
      { new: true, runValidators: true },
    );
    if (!product)
      return response
        .status(404)
        .json({
          error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' },
        });
    response.json({ product });
  } catch (error) {
    handle(error, response, next);
  }
});
productRouter.patch('/:id/inventory', async (request, response, next) => {
  try {
    const { adjustment } = inventorySchema.parse(request.body);
    const product = await Product.findOneAndUpdate(
      {
        _id: request.params.id,
        supplierId: request.auth!.userId,
        stock: mongoose.trusted({ $gte: -adjustment }),
      },
      { $inc: { stock: adjustment } },
      { new: true, runValidators: true },
    );
    if (!product)
      return response
        .status(422)
        .json({
          error: {
            code: 'INVALID_STOCK',
            message: 'Stock cannot become negative',
            fields: { stock: 'Stock cannot become negative' },
          },
        });
    response.json({ product });
  } catch (error) {
    handle(error, response, next);
  }
});
productRouter.patch('/:id/availability', async (request, response, next) => {
  try {
    const input = availabilitySchema.parse(request.body);
    const product = await Product.findOneAndUpdate(
      { _id: request.params.id, supplierId: request.auth!.userId },
      { $set: input },
      { new: true },
    );
    if (!product)
      return response
        .status(404)
        .json({
          error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' },
        });
    response.json({ product });
  } catch (error) {
    handle(error, response, next);
  }
});
productRouter.post(
  '/:id/images',
  upload.array('images', 5),
  async (request, response, next) => {
    const stored: string[] = [];
    try {
      const product = await Product.findOne({
        _id: request.params.id,
        supplierId: request.auth!.userId,
      });
      if (!product)
        return response
          .status(404)
          .json({
            error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' },
          });
      const files = (request.files as Express.Multer.File[]) ?? [];
      if (!files.length)
        return response
          .status(422)
          .json({
            error: {
              code: 'IMAGE_REQUIRED',
              message: 'Choose at least one image',
            },
          });
      const metadata = imageMetadataSchema.parse(request.body);
      for (const file of files) {
        const detected = await fileTypeFromBuffer(file.buffer);
        const extension = extname(file.originalname).toLowerCase();
        if (
          !detected ||
          !['image/jpeg', 'image/png', 'image/webp'].includes(detected.mime) ||
          !['.jpg', '.jpeg', '.png', '.webp'].includes(extension)
        )
          throw new ZodError([
            {
              code: 'custom',
              path: ['images'],
              message: 'Only valid JPEG, PNG, or WebP images are allowed',
            },
          ]);
        const result = await getImageStorage().upload(file.buffer, {
          folder: `fabricflow/products/${request.auth!.userId}`,
          filename: `${product.slug}-${Date.now()}-${stored.length}`,
        });
        stored.push(result.publicId);
        product.images.push({
          ...result,
          altText: metadata.altText,
          primary: metadata.primary && product.images.length === 0,
          order: product.images.length,
        });
      }
      if (
        product.images.length &&
        !product.images.some((image) => image.primary)
      )
        product.images[0]!.primary = true;
      await product.save();
      response.status(201).json({ product });
    } catch (error) {
      await Promise.allSettled(
        stored.map((id) => getImageStorage().remove(id)),
      );
      handle(error, response, next);
    }
  },
);
productRouter.put('/:id/images/order', async (request, response, next) => {
  try {
    const order = (request.body as { publicIds?: unknown }).publicIds;
    if (!Array.isArray(order) || !order.every((id) => typeof id === 'string'))
      return response
        .status(422)
        .json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Provide image public IDs in order',
          },
        });
    const product = await Product.findOne({
      _id: request.params.id,
      supplierId: request.auth!.userId,
    });
    if (!product)
      return response
        .status(404)
        .json({
          error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' },
        });
    const existing = new Map(
      product.images.map((image) => [image.publicId, image]),
    );
    if (order.length !== existing.size || order.some((id) => !existing.has(id)))
      return response
        .status(422)
        .json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Image order must include every image once',
          },
        });
    product.images = order.map((id, index) => ({
      ...existing.get(id)!,
      order: index,
      primary: index === 0,
    }));
    await product.save();
    response.json({ product });
  } catch (error) {
    next(error);
  }
});
productRouter.delete(
  '/:id/images/:publicId',
  async (request, response, next) => {
    try {
      const product = await Product.findOne({
        _id: request.params.id,
        supplierId: request.auth!.userId,
      });
      if (!product)
        return response
          .status(404)
          .json({
            error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' },
          });
      const image = product.images.find(
        (item) => item.publicId === request.params.publicId,
      );
      if (!image)
        return response
          .status(404)
          .json({
            error: { code: 'IMAGE_NOT_FOUND', message: 'Image not found' },
          });
      await getImageStorage().remove(image.publicId);
      product.images = product.images
        .filter((item) => item.publicId !== image.publicId)
        .map((item, index) => ({
          ...item,
          order: index,
          primary: index === 0,
        }));
      await product.save();
      response.json({ product });
    } catch (error) {
      next(error);
    }
  },
);
productRouter.delete('/:id', async (request, response, next) => {
  try {
    const product = await Product.findOne({
      _id: request.params.id,
      supplierId: request.auth!.userId,
    });
    if (!product)
      return response
        .status(404)
        .json({
          error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' },
        });
    await Promise.all(
      product.images.map((image) => getImageStorage().remove(image.publicId)),
    );
    await product.deleteOne();
    response.status(204).send();
  } catch (error) {
    next(error);
  }
});
