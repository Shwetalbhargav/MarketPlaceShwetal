import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { User } from '../features/auth/user.model.js';
import { Product } from '../features/products/product.model.js';
import { Order, fulfillmentStatuses, type FulfillmentStatus } from '../features/commerce/order.model.js';
import { BuyerProfile } from '../features/profiles/profile.models.js';

const buyers = [
  { email: 'buyer1@example.com', businessType: 'Fashion studio', industry: 'Apparel', city: 'Mumbai', state: 'Maharashtra', name: 'Ishaan Kapoor' },
  { email: 'buyer2@example.com', businessType: 'Boutique', industry: 'Womenswear', city: 'Delhi', state: 'Delhi', name: 'Meera Malhotra' },
  { email: 'buyer3@example.com', businessType: 'Design house', industry: 'Home furnishings', city: 'Bengaluru', state: 'Karnataka', name: 'Kabir Nair' },
  { email: 'buyer4@example.com', businessType: 'Garment manufacturer', industry: 'Apparel manufacturing', city: 'Ahmedabad', state: 'Gujarat', name: 'Saanvi Patel' },
  { email: 'buyer5@example.com', businessType: 'Retail brand', industry: 'Lifestyle retail', city: 'Pune', state: 'Maharashtra', name: 'Reyansh Joshi' },
];
const orderStatuses: FulfillmentStatus[] = ['pending', 'accepted', 'preparing', 'completed', 'completed'];

async function main() {
  await connectDatabase(env.MONGODB_URI);
  const credentials: { email: string; password: string }[] = [];
  try {
    const products = (await Product.find({ available: true }).sort({ name: 1 })).filter((product) => product.stock > 0);
    if (products.length < buyers.length) throw new Error('Populate products before buyers');
    let orderCount = 0;
    for (const [buyerIndex, seed] of buyers.entries()) {
      const password = `Buyer#${randomBytes(8).toString('base64url')}8bB`;
      const passwordHash = await bcrypt.hash(password, 12);
      const user = await User.findOneAndUpdate({ email: seed.email }, { $set: { passwordHash, role: 'buyer', verified: true, accountStatus: 'active', onboardingComplete: true }, $setOnInsert: { email: seed.email } }, { new: true, upsert: true, runValidators: true });
      credentials.push({ email: seed.email, password });
      await BuyerProfile.findOneAndUpdate({ userId: user._id }, { $set: { userId: user._id, businessType: seed.businessType, industry: seed.industry, categoriesOfInterest: ['Cotton', 'Linen', 'Silk'], preferredFabrics: ['Canvas', 'Satin', 'Twill'], typicalOrderQuantity: 80 + buyerIndex * 20, budgetMin: 150, budgetMax: 850, preferences: 'Reliable Indian suppliers, consistent color lots, and production-ready lead times.', completedAt: new Date() } }, { upsert: true, new: true, runValidators: true });
      await Order.deleteMany({ buyerId: user._id });
      for (const [statusIndex, status] of orderStatuses.entries()) {
        const product = products[(buyerIndex * orderStatuses.length + statusIndex) % products.length]!;
        const quantity = Math.max(product.moq, 20 + statusIndex * 10);
        const subtotal = product.price * quantity;
        const now = new Date(Date.now() - (statusIndex + buyerIndex * 2) * 86_400_000);
        const statusPosition = fulfillmentStatuses.indexOf(status);
        const events = fulfillmentStatuses.slice(0, statusPosition + 1).map((eventStatus, eventIndex) => ({ status: eventStatus, actorId: eventIndex === 0 ? user._id : product.supplierId, actorRole: eventIndex === 0 ? 'buyer' as const : 'supplier' as const, occurredAt: new Date(now.getTime() + eventIndex * 3_600_000) }));
        await Order.create({ buyerId: user._id, orderNumber: `FF-DEMO-B${buyerIndex + 1}-${String(statusIndex + 1).padStart(2, '0')}`, idempotencyKey: `demo-buyer-${buyerIndex + 1}-${statusIndex + 1}`, status, currency: 'INR', lines: [{ productId: product._id, supplierId: product.supplierId, name: product.name, catalogSlug: `${product.slug}-${product._id}`, imageUrl: product.images[0]?.secureUrl, imageAlt: product.images[0]?.altText, unit: product.unit, quantity, unitPrice: product.price, subtotal }], subtotal, total: subtotal, shippingAddress: { recipient: seed.name, company: seed.businessType, line1: 'Demo Textile Business District', city: seed.city, state: seed.state, postalCode: String(400001 + buyerIndex), country: 'India', phone: `+91 98765 4200${buyerIndex + 1}` }, fulfillments: [{ supplierId: product.supplierId, status, version: statusPosition, statusUpdatedAt: events.at(-1)!.occurredAt, events }], createdAt: now, updatedAt: events.at(-1)!.occurredAt });
        orderCount++;
      }
    }
    console.log(JSON.stringify({ buyers: buyers.length, orders: orderCount, currentOrdersPerBuyer: 3, previousOrdersPerBuyer: 2, credentials }, null, 2));
  } finally {
    await disconnectDatabase();
  }
}

void main();
