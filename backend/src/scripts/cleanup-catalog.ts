import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { Product } from '../features/products/product.model.js';
import { canonicalCategory, canonicalColorFromName, canonicalFabricName } from './catalog-normalization.js';

async function main() {
  await connectDatabase(env.MONGODB_URI);
  let updated = 0;
  try {
    for (const product of await Product.find()) {
      const fabricType = canonicalFabricName(product.fabricType);
      const category = canonicalCategory(product.category);
      const colors = [...new Set(product.images.map((image) => canonicalColorFromName(image.publicId.split('/').at(-1) ?? image.altText)))];
      product.name = fabricType;
      product.fabricType = fabricType;
      product.category = category;
      product.colors = colors;
      product.description = product.description.replace(/mullberry/gi, 'mulberry').replace(/lavendar/gi, 'lavender').replace(/biege/gi, 'beige');
      product.images.forEach((image, index) => { image.altText = `${fabricType} fabric in ${colors[index] ?? colors[0] ?? 'Natural'}`; });
      await product.save();
      updated++;
    }
    console.log(JSON.stringify({ updated }, null, 2));
  } finally {
    await disconnectDatabase();
  }
}

void main();
