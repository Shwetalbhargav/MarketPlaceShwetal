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
  status: 'placed';
  shippingAddress: ShippingAddress;
  createdAt: string;
}
