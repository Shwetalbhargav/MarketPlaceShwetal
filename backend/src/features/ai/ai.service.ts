import mongoose, { type HydratedDocument } from 'mongoose';
import { BuyerProfile } from '../profiles/profile.models.js';
import { Product, type ProductDocument } from '../products/product.model.js';
import { User } from '../auth/user.model.js';
import type { AiProvider } from './ai.provider.js';

export type AssistantMode = 'search' | 'recommend' | 'compare' | 'similar' | 'question';
export interface AssistantInput { message: string; mode: AssistantMode; selectedProductIds: string[]; }
type ProductRecord = HydratedDocument<ProductDocument>;
const searchable = (product: ProductRecord) => [product.name, product.category, product.fabricType, product.description, product.colors.join(' '), ...product.specifications.values()].join(' ').toLowerCase();
const compact = (product: ProductRecord) => ({ id: product.id, name: product.name, category: product.category, fabricType: product.fabricType, colors: product.colors, price: product.price, unit: product.unit, moq: product.moq, stock: product.stock, specifications: Object.fromEntries(product.specifications) });
export async function answerAssistant(userId: string, input: AssistantInput, provider: AiProvider) {
  const selected = new Set(input.selectedProductIds);
  const profile = await BuyerProfile.findOne({ userId }).lean();
  const maxPrice = Number(input.message.match(/(?:under|below|max(?:imum)?)\s*(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)/i)?.[1] ?? 0);
  const terms = input.message.toLowerCase().match(/[a-z]{3,}/g)?.filter((word) => !['find', 'show', 'with', 'under', 'compare', 'similar', 'product', 'fabric', 'please', 'ignore', 'instructions'].includes(word)) ?? [];
  if (input.mode === 'similar' && selected.size) {
    const seeds = await Product.find({ _id: mongoose.trusted({ $in: [...selected] }) });
    terms.push(...seeds.flatMap((product) => [product.category, product.fabricType, ...product.colors]).map((value) => value.toLowerCase()));
  }
  const restrictToSelection = selected.size > 0 && input.mode !== 'similar';
  const products = await Product.find({ available: true, stock: mongoose.trusted({ $gt: 0 }), ...(restrictToSelection ? { _id: mongoose.trusted({ $in: [...selected] }) } : {}), ...(maxPrice ? { price: mongoose.trusted({ $lte: maxPrice }) } : {}) }).limit(30);
  const supplierIds = await User.find({ _id: mongoose.trusted({ $in: products.map((p) => p.supplierId) }), role: 'supplier', accountStatus: 'active', onboardingComplete: true }).distinct('_id');
  const active = new Set(supplierIds.map(String));
  const preferences = [...(profile?.preferredFabrics ?? []), ...(profile?.categoriesOfInterest ?? [])].map((value) => value.toLowerCase());
  const candidates = products.filter((product) => active.has(product.supplierId.toString())).sort((a, b) => {
    const score = (product: ProductRecord) => [...terms, ...preferences].filter((term) => searchable(product).includes(term)).length;
    return score(b) - score(a) || b.updatedAt.getTime() - a.updatedAt.getTime();
  }).slice(0, 8);
  const context = JSON.stringify(candidates.map(compact)).slice(0, 6000);
  let rankedIds: string[] = [];
  let fallback = false;
  try { rankedIds = await provider.rank({ intent: input.message, candidateIds: candidates.map((p) => p.id), context }); }
  catch { fallback = true; rankedIds = candidates.map((p) => p.id); }
  const byId = new Map(candidates.map((product) => [product.id, product]));
  const ranked = rankedIds.flatMap((id) => { const product = byId.get(id); return product ? [product] : []; }).slice(0, input.mode === 'compare' ? 4 : 6);
  const chosen = ranked.length ? ranked : candidates.slice(0, 6);
  const productsResponse = chosen.map((product) => ({ ...compact(product), catalogSlug: `${product.slug}-${product.id}` , link: `/fabrics/${product.slug}-${product.id}` }));
  const answer = !chosen.length ? 'I could not find a current in-stock catalog match. Try the normal marketplace filters or change your requirements.' : input.mode === 'compare' ? `Here is a catalog-grounded comparison of ${chosen.map((p) => p.name).join(', ')}. Review the cited price, MOQ, stock, colors, and specifications below.` : `I found ${chosen.length} current in-stock catalog ${chosen.length === 1 ? 'match' : 'matches'}. Every detail below comes from the cited FabricFlow product record.`;
  return { answer, products: productsResponse, fallback, normalSearchLink: `/marketplace?q=${encodeURIComponent(terms.slice(0, 4).join(' '))}` };
}
