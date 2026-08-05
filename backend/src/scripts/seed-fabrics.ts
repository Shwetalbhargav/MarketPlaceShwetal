import { readdir, readFile } from 'node:fs/promises';
import {
  basename,
  dirname,
  extname,
  join,
  relative,
  resolve,
  sep,
} from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Types } from 'mongoose';
import { Product } from '../features/products/product.model.js';
import type { ImageStorage } from '../features/products/storage.js';

interface SeedOptions {
  rootDir: string;
  supplierId: Types.ObjectId;
  storage: ImageStorage;
  dryRun: boolean;
}
const supported = new Set(['.jpg', '.jpeg', '.png', '.webp']);
async function walk(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((entry) =>
      entry.isDirectory()
        ? walk(join(directory, entry.name))
        : Promise.resolve([join(directory, entry.name)]),
    ),
  );
  return nested.flat();
}
const normalize = (value: string) =>
  value.replace(/\.+$/, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
const slug = (value: string) =>
  normalize(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export async function seedFabricCatalog(options: SeedOptions) {
  const everyPath = (await walk(options.rootDir)).filter((path) =>
    supported.has(extname(path).toLowerCase()),
  );
  const selected = everyPath.filter((path) => {
    const top = relative(options.rootDir, path).split(sep)[0]?.toLowerCase();
    return top === 'cotton' || top === 'silk';
  });
  const groups = new Map<string, string[]>();
  for (const path of selected) {
    const key = dirname(path);
    groups.set(key, [...(groups.get(key) ?? []), path]);
  }
  const report = {
    scanned: everyPath.length,
    selected: selected.length,
    products: groups.size,
    uploads: 0,
    upserts: 0,
    dryRun: options.dryRun,
  };
  if (options.dryRun) return report;
  for (const [directory, paths] of groups) {
    const parts = relative(options.rootDir, directory).split(sep);
    const category = normalize(parts[0] ?? 'Fabric');
    const fabricType = normalize(parts.at(-1) ?? category);
    const productSlug = slug(`${category}-${fabricType}`);
    const existing = await Product.findOne({
      supplierId: options.supplierId,
      slug: productSlug,
    });
    const known = new Set(
      existing?.images.map((image) => image.publicId) ?? [],
    );
    const uploaded: string[] = [];
    const images = existing?.images.map((image) => ({ ...image })) ?? [];
    try {
      for (const path of paths) {
        const publicId = `fabricflow/seed/${category.toLowerCase()}/${productSlug}/${slug(basename(path, extname(path)))}`;
        if (known.has(publicId)) continue;
        const stored = await options.storage.upload(await readFile(path), {
          folder: `fabricflow/seed/${category.toLowerCase()}/${productSlug}`,
          filename: slug(basename(path, extname(path))),
        });
        uploaded.push(stored.publicId);
        images.push({
          ...stored,
          altText: `${fabricType} fabric in ${normalize(basename(path, extname(path)).split('-').at(-1) ?? 'color')}`,
          primary: images.length === 0,
          order: images.length,
        });
        report.uploads++;
      }
      await Product.updateOne(
        { supplierId: options.supplierId, slug: productSlug },
        {
          $set: {
            name: fabricType,
            category,
            fabricType,
            description: `Supplied ${fabricType} fabric suitable for professional textile sourcing.`,
            colors: paths.map((path) =>
              normalize(
                basename(path, extname(path)).split('-').at(-1) ?? 'Natural',
              ),
            ),
            specifications: { source: 'FabricFlow supplied catalog' },
            price: 1,
            unit: 'meter',
            moq: 1,
            stock: 0,
            available: true,
            images,
          },
          $setOnInsert: { supplierId: options.supplierId, slug: productSlug },
        },
        { upsert: true, runValidators: true },
      );
      report.upserts++;
    } catch (error) {
      await Promise.allSettled(
        uploaded.map((id) => options.storage.remove(id)),
      );
      throw error;
    }
  }
  return report;
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const rootDir = resolve(process.cwd(), '..', 'Images');
  if (dryRun) {
    console.log(
      JSON.stringify(
        await seedFabricCatalog({
          rootDir,
          supplierId: new (await import('mongoose')).default.Types.ObjectId(),
          storage: {
            upload: async () => {
              throw new Error('Dry-run storage cannot upload');
            },
            remove: async () => undefined,
          },
          dryRun: true,
        }),
        null,
        2,
      ),
    );
    return;
  }
  const [
    { connectDatabase, disconnectDatabase },
    { env },
    { User },
    { cloudinaryStorage },
  ] = await Promise.all([
    import('../config/database.js'),
    import('../config/env.js'),
    import('../features/auth/user.model.js'),
    import('../features/products/storage.js'),
  ]);
  if (!env.SEED_SUPPLIER_EMAIL)
    throw new Error('SEED_SUPPLIER_EMAIL is required for a real seed');
  await connectDatabase(env.MONGODB_URI);
  try {
    const user = await User.findOne({
      email: env.SEED_SUPPLIER_EMAIL,
      role: 'supplier',
      onboardingComplete: true,
    });
    if (!user)
      throw new Error('Seed Supplier must exist and have completed onboarding');
    console.log(
      JSON.stringify(
        await seedFabricCatalog({
          rootDir,
          supplierId: user._id,
          storage: cloudinaryStorage,
          dryRun: false,
        }),
        null,
        2,
      ),
    );
  } finally {
    await disconnectDatabase();
  }
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
