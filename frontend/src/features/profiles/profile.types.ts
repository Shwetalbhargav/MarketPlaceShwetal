import type { UserRole } from '../auth/auth.types';

export interface BuyerProfile {
  businessType: string;
  industry: string;
  categoriesOfInterest: string[];
  preferredFabrics: string[];
  typicalOrderQuantity: number;
  budgetMin: number;
  budgetMax: number;
  preferences: string;
}
export interface SupplierProfile {
  businessName: string;
  businessType: string;
  contactName: string;
  phone: string;
  address: {
    street: string;
    city: string;
    region: string;
    postalCode: string;
    country: string;
  };
  operatingHours: string;
  workingDays: string[];
  categories: string[];
  fabricsOffered: string[];
  defaultMoq: number;
  defaultMoqUnit: string;
  businessInformation: string;
}
export type RoleProfile = BuyerProfile | SupplierProfile;
export interface ProfileResponse {
  role: UserRole;
  complete?: boolean;
  profile: Partial<RoleProfile> | null;
}
