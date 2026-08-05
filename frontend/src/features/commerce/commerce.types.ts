export interface CartLine {
  productId: string;
  supplierId: string;
  name: string;
  catalogSlug: string;
  imageUrl?: string;
  imageAlt?: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}
export interface Cart {
  currency: 'INR';
  lines: CartLine[];
  subtotal: number;
  total: number;
}
export interface ShippingAddress {
  recipient: string;
  company?: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone: string;
}
export interface Order extends Cart {
  _id: string;
  orderNumber: string;
  status: FulfillmentStatus;
  shippingAddress: ShippingAddress;
  createdAt: string;
  updatedAt: string;
  fulfillments: SupplierFulfillment[];
}
export type FulfillmentStatus = 'pending' | 'accepted' | 'preparing' | 'ready_for_dispatch' | 'completed';
export interface StatusEvent {
  status: FulfillmentStatus;
  actorRole: 'buyer' | 'supplier';
  occurredAt: string;
}
export interface SupplierFulfillment {
  supplierId: string;
  status: FulfillmentStatus;
  version: number;
  statusUpdatedAt: string;
  events: StatusEvent[];
}
export interface SupplierOrder extends Omit<Order, 'fulfillments'> {
  version: number;
  statusUpdatedAt: string;
  events: StatusEvent[];
}
export interface Pagination { page: number; limit: number; total: number; pages: number }
