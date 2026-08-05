import type {
  CatalogFacets,
  CatalogProduct,
  CatalogResponse,
} from './marketplace.types';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api';
async function publicRequest<T>(
  path: string,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, { signal });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as {
      error?: { message?: string };
    };
    throw new Error(body.error?.message ?? 'Marketplace request failed');
  }
  return (await response.json()) as T;
}
export const marketplaceApi = {
  featured: (signal?: AbortSignal) =>
    publicRequest<{ items: CatalogProduct[] }>('/marketplace/featured', signal),
  facets: (signal?: AbortSignal) =>
    publicRequest<{ facets: CatalogFacets }>('/marketplace/facets', signal),
  search: (query: URLSearchParams, signal?: AbortSignal) =>
    publicRequest<CatalogResponse>(`/marketplace/products?${query}`, signal),
  detail: (slug: string, signal?: AbortSignal) =>
    publicRequest<{ product: CatalogProduct }>(
      `/marketplace/products/${slug}`,
      signal,
    ),
  related: (slug: string, signal?: AbortSignal) =>
    publicRequest<{ items: CatalogProduct[] }>(
      `/marketplace/products/${slug}/related`,
      signal,
    ),
};

export const optimizedImageUrl = (url: string, width: number) => {
  if (!url.includes('/upload/')) return url;
  return url.replace('/upload/', `/upload/f_auto,q_auto,c_limit,w_${width}/`);
};
