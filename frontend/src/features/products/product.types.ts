export interface ProductImage {
  secureUrl: string;
  publicId: string;
  altText: string;
  primary: boolean;
  order: number;
}
export interface Product {
  _id: string;
  name: string;
  category: string;
  fabricType: string;
  description: string;
  colors: string[];
  specifications: Record<string, string>;
  price: number;
  unit: 'meter' | 'yard' | 'piece' | 'kilogram';
  moq: number;
  stock: number;
  available: boolean;
  images: ProductImage[];
}
export type ProductInput = Omit<Product, '_id' | 'images'>;
