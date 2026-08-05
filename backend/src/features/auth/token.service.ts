import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import type { UserRole } from './auth.types.js';

export const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');
export const createOpaqueToken = () => randomBytes(32).toString('hex');
export const signAccessToken = (userId: string, role: UserRole) =>
  jwt.sign({ role }, env.JWT_ACCESS_SECRET, {
    subject: userId,
    expiresIn: env.JWT_ACCESS_TTL as NonNullable<jwt.SignOptions['expiresIn']>,
    issuer: 'fabricflow-api',
    audience: 'fabricflow-web',
  });

export function verifyAccessToken(token: string) {
  return jwt.verify(token, env.JWT_ACCESS_SECRET, {
    issuer: 'fabricflow-api',
    audience: 'fabricflow-web',
  }) as jwt.JwtPayload & { role: UserRole };
}
