export type UserRole = 'buyer' | 'supplier';
export type AccountStatus = 'active' | 'disabled';

export interface PublicUser {
  id: string;
  email: string;
  role: UserRole;
  verified: boolean;
  accountStatus: AccountStatus;
}

declare module 'express-serve-static-core' {
  interface Request {
    auth?: { userId: string; role: UserRole };
  }
}
