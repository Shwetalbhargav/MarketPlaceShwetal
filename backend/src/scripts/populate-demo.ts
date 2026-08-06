import { randomBytes } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path';
import bcrypt from 'bcryptjs';
import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { User } from '../features/auth/user.model.js';
import { Product } from '../features/products/product.model.js';
import { SupplierProfile } from '../features/profiles/profile.models.js';
import { canonicalCategory, canonicalColorFromName, canonicalFabricName, normalizeCatalogText } from './catalog-normalization.js';

const supported = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const normalize = normalizeCatalogText;
const slug = (value: string) => normalize(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function walk(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map((entry) => entry.isDirectory() ? walk(join(directory, entry.name)) : Promise.resolve([join(directory, entry.name)])));
  return nested.flat();
}

const supplierSeeds = [
  { email: 'supplier1@example.com', businessName: 'Surat Loom Works', businessType: 'Manufacturer', contactName: 'Aarav Mehta', phone: '+91 98765 41001', city: 'Surat', region: 'Gujarat', postalCode: '395003' },
  { email: 'supplier2@example.com', businessName: 'Mumbai Textile House', businessType: 'Wholesaler', contactName: 'Diya Shah', phone: '+91 98765 41002', city: 'Mumbai', region: 'Maharashtra', postalCode: '400003' },
  { email: 'supplier3@example.com', businessName: 'Bengaluru Fabric Studio', businessType: 'Distributor', contactName: 'Vivaan Rao', phone: '+91 98765 41003', city: 'Bengaluru', region: 'Karnataka', postalCode: '560002' },
  { email: 'supplier4@example.com', businessName: 'Jaipur Heritage Fabrics', businessType: 'Manufacturer', contactName: 'Anaya Sharma', phone: '+91 98765 41004', city: 'Jaipur', region: 'Rajasthan', postalCode: '302003' },
  { email: 'supplier5@example.com', businessName: 'Kolkata Weave Company', businessType: 'Exporter', contactName: 'Arjun Sen', phone: '+91 98765 41005', city: 'Kolkata', region: 'West Bengal', postalCode: '700007' },
];

const basePrices: Record<string, number> = { Cotton: 180, Linen: 340, Polyester: 140, 'Rayon / Viscose': 220, Silk: 680, Wool: 520 };

async function cloudinaryResources() {
  const resources = new Map<string, { secureUrl: string; width: number; height: number }>();
  let nextCursor: string | undefined;
  do {
    const page = await cloudinary.api.resources({ type: 'upload', resource_type: 'image', prefix: 'fabricflow/seed/', max_results: 500, next_cursor: nextCursor });
    for (const item of page.resources) resources.set(item.public_id, { secureUrl: item.secure_url, width: item.width, height: item.height });
    nextCursor = page.next_cursor;
  } while (nextCursor);
  return resources;
}

async function upload(path: string, publicId: string): Promise<{ secureUrl: string; width: number; height: number }> {
  const buffer = await readFile(path);
  const result = await new Promise<UploadApiResponse>((resolveUpload, rejectUpload) => {
    const stream = cloudinary.uploader.upload_stream({ public_id: publicId, overwrite: false, resource_type: 'image', transformation: [{ quality: 'auto', fetch_format: 'auto' }] }, (error, response) => error || !response ? rejectUpload(error ?? new Error('Cloudinary upload failed')) : resolveUpload(response));
    stream.end(buffer);
  });
  return { secureUrl: result.secure_url, width: result.width, height: result.height };
}

async function main() {
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) throw new Error('Cloudinary credentials are required');
  cloudinary.config({ cloud_name: env.CLOUDINARY_CLOUD_NAME, api_key: env.CLOUDINARY_API_KEY, api_secret: env.CLOUDINARY_API_SECRET, secure: true });
  await connectDatabase(env.MONGODB_URI);
  const credentials: { email: string; password: string }[] = [];
  try {
    const suppliers = [];
    for (const seed of supplierSeeds) {
      const password = `Demo#${randomBytes(8).toString('base64url')}9aA`;
      const passwordHash = await bcrypt.hash(password, 12);
      const user = await User.findOneAndUpdate({ email: seed.email }, { $set: { passwordHash, role: 'supplier', verified: true, accountStatus: 'active', onboardingComplete: true }, $setOnInsert: { email: seed.email } }, { new: true, upsert: true, runValidators: true });
      credentials.push({ email: seed.email, password });
      suppliers.push(user);
      await SupplierProfile.findOneAndUpdate({ userId: user._id }, { $set: { ...seed, userId: user._id, address: { street: 'Textile Market Road', city: seed.city, region: seed.region, postalCode: seed.postalCode, country: 'India' }, operatingHours: '09:00 AM - 06:00 PM', workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], categories: ['Cotton', 'Linen', 'Polyester', 'Rayon / Viscose', 'Silk', 'Wool'], fabricsOffered: ['Canvas', 'Chiffon', 'Crepe', 'Satin', 'Twill', 'Voile'], defaultMoq: 20, defaultMoqUnit: 'meter', businessInformation: 'Demo supplier for the FabricFlow marketplace.', completedAt: new Date() } }, { upsert: true, new: true, runValidators: true });
    }

    const rootDir = resolve(process.cwd(), '..', 'Images');
    const paths = (await walk(rootDir)).filter((path) => supported.has(extname(path).toLowerCase())).sort();
    const groups = new Map<string, string[]>();
    for (const path of paths) groups.set(dirname(path), [...(groups.get(dirname(path)) ?? []), path]);
    const existingCloud = await cloudinaryResources();
    let uploaded = 0;
    let reused = 0;
    let productIndex = 0;
    for (const [directory, imagePaths] of [...groups.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      const parts = relative(rootDir, directory).split(sep);
      const rawCategory = normalize(parts[0] ?? 'Fabric');
      const rawFabricType = normalize(parts.at(-1) ?? rawCategory);
      const category = canonicalCategory(rawCategory);
      const fabricType = canonicalFabricName(rawFabricType);
      const productSlug = slug(`${rawCategory}-${rawFabricType}`);
      const supplier = suppliers[productIndex % suppliers.length]!;
      const images = [];
      for (const [order, path] of imagePaths.sort().entries()) {
        const publicId = `fabricflow/seed/${slug(category)}/${productSlug}/${slug(basename(path, extname(path)))}`;
        let stored = existingCloud.get(publicId);
        if (stored) reused++;
        else {
          stored = await upload(path, publicId);
          existingCloud.set(publicId, stored);
          uploaded++;
          console.log(`Uploaded ${uploaded}/${paths.length}: ${basename(path)}`);
        }
        images.push({ ...stored, publicId, altText: `${fabricType} fabric in ${canonicalColorFromName(basename(path, extname(path)))}`, primary: order === 0, order });
      }
      const price = (basePrices[category] ?? 250) + (productIndex % 4) * 25;
      await Product.findOneAndUpdate({ supplierId: supplier._id, slug: productSlug }, { $set: { supplierId: supplier._id, slug: productSlug, name: fabricType, category, fabricType, description: `Premium ${fabricType.toLowerCase()} supplied by ${supplierSeeds[productIndex % supplierSeeds.length]!.businessName}. Suitable for apparel, interiors, sampling, and production orders.`, colors: [...new Set(imagePaths.map((path) => canonicalColorFromName(basename(path, extname(path)))))], specifications: { origin: 'India', composition: category, quality: 'Commercial grade', leadTime: `${3 + (productIndex % 5)} business days` }, price, unit: 'meter', moq: 20 + (productIndex % 4) * 10, stock: 400 + productIndex * 35, available: true, images } }, { upsert: true, new: true, runValidators: true });
      productIndex++;
    }
    console.log(JSON.stringify({ suppliers: suppliers.length, products: groups.size, images: paths.length, cloudinaryUploaded: uploaded, cloudinaryReused: reused, credentials }, null, 2));
  } finally {
    await disconnectDatabase();
  }
}

void main();
