export type UserRole = 'buyer' | 'supplier';
export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  verified: boolean;
  accountStatus: 'active' | 'disabled';
  onboardingComplete: boolean;
}
export interface ApiErrorShape {
  error?: { code?: string; message?: string; fields?: Record<string, string> };
}
