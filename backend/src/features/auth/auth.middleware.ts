import type { RequestHandler } from 'express';
import { User } from './user.model.js';
import type { UserRole } from './auth.types.js';
import { verifyAccessToken } from './token.service.js';

export const authenticate: RequestHandler = async (request, response, next) => {
  const [scheme, token] = request.headers.authorization?.split(' ') ?? [];
  if (scheme !== 'Bearer' || !token)
    return response.status(401).json({
      error: {
        code: 'UNAUTHENTICATED',
        message: 'Authentication is required',
      },
    });
  try {
    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub).select('role accountStatus');
    if (!user || user.accountStatus !== 'active')
      return response.status(401).json({
        error: {
          code: 'ACCOUNT_UNAVAILABLE',
          message: 'This account is unavailable',
        },
      });
    request.auth = { userId: user.id, role: user.role };
    next();
  } catch {
    return response.status(401).json({
      error: { code: 'TOKEN_EXPIRED', message: 'Your session has expired' },
    });
  }
};

export const authorize =
  (...roles: UserRole[]): RequestHandler =>
  (request, response, next) => {
    if (!request.auth)
      return response.status(401).json({
        error: {
          code: 'UNAUTHENTICATED',
          message: 'Authentication is required',
        },
      });
    if (!roles.includes(request.auth.role))
      return response.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'You do not have access to this resource',
        },
      });
    next();
  };
