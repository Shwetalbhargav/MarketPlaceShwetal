import { Schema, model } from 'mongoose';
import type { AccountStatus, PublicUser, UserRole } from './auth.types.js';

export interface RefreshSession {
  tokenHash: string;
  expiresAt: Date;
  createdAt: Date;
}

export interface UserDocument {
  email: string;
  passwordHash: string;
  role: UserRole;
  verified: boolean;
  accountStatus: AccountStatus;
  onboardingComplete: boolean;
  refreshSessions: RefreshSession[];
  verificationTokenHash: string | undefined;
  verificationExpiresAt: Date | undefined;
  resetTokenHash: string | undefined;
  resetExpiresAt: Date | undefined;
  createdAt: Date;
  updatedAt: Date;
  toPublic(): PublicUser;
}

const refreshSessionSchema = new Schema<RefreshSession>(
  {
    tokenHash: { type: String, required: true, select: false },
    expiresAt: { type: Date, required: true },
    createdAt: { type: Date, required: true },
  },
  { _id: false },
);

const userSchema = new Schema<UserDocument>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['buyer', 'supplier'], required: true },
    verified: { type: Boolean, default: false },
    accountStatus: {
      type: String,
      enum: ['active', 'disabled'],
      default: 'active',
    },
    onboardingComplete: { type: Boolean, default: false },
    refreshSessions: {
      type: [refreshSessionSchema],
      default: [],
      select: false,
    },
    verificationTokenHash: { type: String, select: false },
    verificationExpiresAt: { type: Date, select: false },
    resetTokenHash: { type: String, select: false },
    resetExpiresAt: { type: Date, select: false },
  },
  { timestamps: true },
);

userSchema.index({ 'refreshSessions.expiresAt': 1 });
userSchema.methods.toPublic = function (): PublicUser {
  return {
    id: this._id.toString(),
    email: this.email,
    role: this.role,
    verified: this.verified,
    accountStatus: this.accountStatus,
    onboardingComplete: this.onboardingComplete,
  };
};
userSchema.set('toJSON', {
  transform: (_doc, value) => {
    Reflect.deleteProperty(value, 'passwordHash');
    Reflect.deleteProperty(value, 'refreshSessions');
    Reflect.deleteProperty(value, 'verificationTokenHash');
    Reflect.deleteProperty(value, 'resetTokenHash');
    return value;
  },
});

export const User = model<UserDocument>('User', userSchema);
