import { apiRequest, getAccessToken } from '../auth/api';
import type { Product, ProductInput } from './product.types';
const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api';
export const productApi = {
  list: (options: { page?: number; sortBy?: string; order?: string } = {}) => {
    const query = new URLSearchParams();
    if (options.page) query.set('page', String(options.page));
    if (options.sortBy) query.set('sortBy', options.sortBy);
    if (options.order) query.set('order', options.order);
    const suffix = query.size ? `?${query}` : '';
    return apiRequest<{
      items: Product[];
      pagination: { page: number; total: number; pages: number };
    }>(`/products${suffix}`);
  },
  dashboard: () =>
    apiRequest<{
      summary: {
        products: number;
        totalStock: number;
        availableProducts: number;
        lowStock: number;
      };
    }>('/products/dashboard'),
  get: (id: string) => apiRequest<{ product: Product }>(`/products/${id}`),
  create: (body: ProductInput) =>
    apiRequest<{ product: Product }>('/products', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  update: (id: string, body: Partial<ProductInput>) =>
    apiRequest<{ product: Product }>(`/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  remove: (id: string) =>
    apiRequest<void>(`/products/${id}`, { method: 'DELETE' }),
  inventory: (id: string, adjustment: number) =>
    apiRequest<{ product: Product }>(`/products/${id}/inventory`, {
      method: 'PATCH',
      body: JSON.stringify({ adjustment }),
    }),
  availability: (id: string, available: boolean) =>
    apiRequest<{ product: Product }>(`/products/${id}/availability`, {
      method: 'PATCH',
      body: JSON.stringify({ available }),
    }),
  removeImage: (id: string, publicId: string) =>
    apiRequest<{ product: Product }>(`/products/${id}/images`, {
      method: 'DELETE',
      body: JSON.stringify({ publicId }),
    }),
  reorder: (id: string, publicIds: string[]) =>
    apiRequest<{ product: Product }>(`/products/${id}/images/order`, {
      method: 'PUT',
      body: JSON.stringify({ publicIds }),
    }),
};
export const uploadImages = (
  id: string,
  files: File[],
  altText: string,
  onProgress: (n: number) => void,
) =>
  new Promise<Product>((resolve, reject) => {
    const data = new FormData();
    files.forEach((file) => data.append('images', file));
    data.append('altText', altText);
    data.append('primary', 'true');
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_URL}/products/${id}/images`);
    xhr.withCredentials = true;
    const token = getAccessToken();
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.upload.onprogress = (event) =>
      event.lengthComputable &&
      onProgress(Math.round((event.loaded / event.total) * 100));
    xhr.onload = () => {
      const body = JSON.parse(xhr.responseText || '{}') as {
        product?: Product;
        error?: { message?: string };
      };
      if (body.product) resolve(body.product);
      else reject(new Error(body.error?.message ?? 'Upload failed'));
    };
    xhr.onerror = () => reject(new Error('Upload failed'));
    xhr.send(data);
  });
