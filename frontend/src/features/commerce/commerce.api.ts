import { apiRequest } from '../auth/api';
import type { Cart, FulfillmentStatus, Order, Pagination, ShippingAddress, SupplierOrder } from './commerce.types';

export const notifyCartChanged = () =>
  window.dispatchEvent(new Event('cart:changed'));
export const commerceApi = {
  cart: () => apiRequest<{ cart: Cart }>('/cart'),
  add: async (productId: string, quantity: number) => {
    const result = await apiRequest<{ cart: Cart }>('/cart/items', {
      method: 'POST',
      body: JSON.stringify({ productId, quantity }),
    });
    notifyCartChanged();
    return result;
  },
  update: async (productId: string, quantity: number) => {
    const result = await apiRequest<{ cart: Cart }>(
      `/cart/items/${productId}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ quantity }),
      },
    );
    notifyCartChanged();
    return result;
  },
  remove: async (productId: string) => {
    const result = await apiRequest<{ cart: Cart }>(
      `/cart/items/${productId}`,
      { method: 'DELETE' },
    );
    notifyCartChanged();
    return result;
  },
  clear: async () => {
    await apiRequest<void>('/cart', { method: 'DELETE' });
    notifyCartChanged();
  },
  preview: () => apiRequest<{ preview: Cart }>('/checkout/preview'),
  place: (shippingAddress: ShippingAddress, idempotencyKey: string) =>
    apiRequest<{ order: Order; duplicate: boolean }>('/checkout/orders', {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify({ shippingAddress }),
    }),
  order: (orderNumber: string) =>
    apiRequest<{ order: Order }>(`/orders/${orderNumber}`),
  buyerOrders: (query = '') => apiRequest<{ items: Order[]; pagination: Pagination }>(`/orders${query}`),
  supplierOrders: (query = '') => apiRequest<{ items: SupplierOrder[]; pagination: Pagination }>(`/supplier/orders${query}`),
  supplierOrder: (orderNumber: string) => apiRequest<{ order: SupplierOrder }>(`/supplier/orders/${orderNumber}`),
  updateStatus: (orderNumber: string, status: FulfillmentStatus, version: number) =>
    apiRequest<{ order: SupplierOrder }>(`/supplier/orders/${orderNumber}/status`, { method: 'PATCH', body: JSON.stringify({ status, version }) }),
  supplierDashboard: () => apiRequest<{ summary: { products: number; totalStock: number; availableProducts: number; lowStock: number; incomingOrders: number; activeOrders: number; completedOrders: number } }>('/supplier/orders/dashboard'),
};
