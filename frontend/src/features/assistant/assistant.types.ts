import type { CatalogProduct } from '../marketplace/marketplace.types';
export type AssistantMode = 'search' | 'recommend' | 'compare' | 'similar' | 'question';
export interface AssistantProduct extends Omit<CatalogProduct, 'images'> { id: string; link: string; }
export interface AssistantResponse { answer: string; products: AssistantProduct[]; fallback: boolean; normalSearchLink: string; }
export interface AssistantMessage { role: 'user' | 'assistant'; text: string; products?: AssistantProduct[]; fallback?: boolean; normalSearchLink?: string; }
