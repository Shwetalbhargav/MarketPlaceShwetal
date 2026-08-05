export interface CatalogImage {
  secureUrl: string;
  altText: string;
  width: number;
  height: number;
  primary: boolean;
  order: number;
}
export interface CatalogProduct {
  _id: string;
  catalogSlug: string;
  name: string;
  category: string;
  fabricType: string;
  description: string;
  colors: string[];
  specifications: Record<string, string>;
  price: number;
  unit: string;
  moq: number;
  stock: number;
  images: CatalogImage[];
}
export interface CatalogResponse {
  items: CatalogProduct[];
  pagination: { page: number; limit: number; total: number; pages: number };
}
export interface FacetValue {
  _id: string;
  count: number;
}
export interface CatalogFacets {
  categories: FacetValue[];
  fabrics: FacetValue[];
  colors: FacetValue[];
  price: { min: number; max: number };
}
