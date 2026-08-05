import bcrypt from 'bcryptjs';
import { Router } from 'express';
import type { CookieOptions } from 'express';
import { MongoServerError } from 'mongodb';
import { ZodError, type ZodSchema } from 'zod';
import { env } from '../../config/env.js';
import { authenticate, authorize } from './auth.middleware.js';
import {
  emailSchema,
  loginSchema,
  registerSchema,
  resetSchema,
  tokenSchema,
} from './auth.schemas.js';
import {
  createOpaqueToken,
  hashToken,
  signAccessToken,
} from './token.service.js';
import { User } from './user.model.js';

export const authRouter = Router();
const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
  path: '/api/auth',
  maxAge: env.JWT_REFRESH_TTL_DAYS * 86_400_000,
};
const parse = <T>(schema: ZodSchema<T>, body: unknown) => schema.parse(body);
const fieldErrors = (error: ZodError) =>
  Object.fromEntries(
    error.issues.map((issue) => [
      issue.path.join('.') || 'body',
      issue.message,
    ]),
  );

function setRefreshCookie(
  response: Parameters<typeof authRouter.post>[1] extends never
    ? never
    : import('express').Response,
  token: string,
) {
  response.cookie(env.COOKIE_NAME, token, cookieOptions);
}
function clearRefreshCookie(response: import('express').Response) {
  response.clearCookie(env.COOKIE_NAME, {
    ...cookieOptions,
    maxAge: undefined,
  });
}
async function issueSession(user: InstanceType<typeof User>) {
  const refreshToken = createOpaqueToken();
  user.refreshSessions = user.refreshSessions.filter(
    (session) => session.expiresAt > new Date(),
  );
  user.refreshSessions.push({
    tokenHash: hashToken(refreshToken),
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + env.JWT_REFRESH_TTL_DAYS * 86_400_000),
  });
  await user.save();
  return { accessToken: signAccessToken(user.id, user.role), refreshToken };
}

authRouter.post('/register', async (request, response, next) => {
  try {
    const input = parse(registerSchema, request.body);
    if (await User.exists({ email: input.email }))
      return response.status(409).json({
        error: {
          code: 'EMAIL_IN_USE',
          message: 'An account already uses this email',
        },
      });
    const verificationToken = createOpaqueToken();
    const user = await User.create({
      email: input.email,
      passwordHash: await bcrypt.hash(input.password, 12),
      role: input.role,
      verificationTokenHash: hashToken(verificationToken),
      verificationExpiresAt: new Date(Date.now() + 86_400_000),
    });
    response.status(201).json({
      user: user.toPublic(),
      ...(env.NODE_ENV === 'development'
        ? { developmentVerificationToken: verificationToken }
        : {}),
    });
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000)
      return response.status(409).json({
        error: {
          code: 'EMAIL_IN_USE',
          message: 'An account already uses this email',
        },
      });
    if (error instanceof ZodError)
      return response.status(422).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Please correct the highlighted fields',
          fields: fieldErrors(error),
        },
      });
    next(error);
  }
});

authRouter.post('/verify-email', async (request, response, next) => {
  try {
    const { token } = parse(tokenSchema, request.body);
    const pendingUser = await User.findOne({
      verificationTokenHash: hashToken(token),
    }).select('+verificationExpiresAt');
    if (
      !pendingUser ||
      !pendingUser.verificationExpiresAt ||
      pendingUser.verificationExpiresAt <= new Date()
    )
      return response.status(400).json({
        error: {
          code: 'INVALID_TOKEN',
          message: 'This verification link is invalid or expired',
        },
      });
    const user = await User.findByIdAndUpdate(
      pendingUser.id,
      {
        $set: { verified: true },
        $unset: { verificationTokenHash: 1, verificationExpiresAt: 1 },
      },
      { new: true },
    );
    if (!user)
      return response.status(400).json({
        error: {
          code: 'INVALID_TOKEN',
          message: 'This verification link is invalid or expired',
        },
      });
    response.json({ user: user.toPublic() });
  } catch (error) {
    if (error instanceof ZodError)
      return response.status(422).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid verification token',
          fields: fieldErrors(error),
        },
      });
    next(error);
  }
});

authRouter.post('/login', async (request, response, next) => {
  try {
    const input = parse(loginSchema, request.body);
    const user = await User.findOne({ email: input.email }).select(
      '+passwordHash +refreshSessions +refreshSessions.tokenHash',
    );
    if (!user || !(await bcrypt.compare(input.password, user.passwordHash)))
      return response.status(401).json({
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Email or password is incorrect',
        },
      });
    if (user.accountStatus !== 'active')
      return response.status(403).json({
        error: {
          code: 'ACCOUNT_DISABLED',
          message: 'This account has been disabled',
        },
      });
    if (!user.verified)
      return response.status(403).json({
        error: {
          code: 'VERIFICATION_REQUIRED',
          message: 'Verify your email before signing in',
        },
      });
    const session = await issueSession(user);
    setRefreshCookie(response, session.refreshToken);
    response.json({ accessToken: session.accessToken, user: user.toPublic() });
  } catch (error) {
    if (error instanceof ZodError)
      return response.status(422).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Please correct the highlighted fields',
          fields: fieldErrors(error),
        },
      });
    next(error);
  }
});

authRouter.post('/refresh', async (request, response, next) => {
  try {
    const refreshToken = request.cookies?.[env.COOKIE_NAME] as
      string | undefined;
    if (!refreshToken)
      return response.status(401).json({
        error: {
          code: 'REFRESH_REQUIRED',
          message: 'Your session has expired',
        },
      });
    const tokenHash = hashToken(refreshToken);
    const user = await User.findOne({
      'refreshSessions.tokenHash': tokenHash,
    }).select('+refreshSessions +refreshSessions.tokenHash');
    const session = user?.refreshSessions.find(
      (item) => item.tokenHash === tokenHash && item.expiresAt > new Date(),
    );
    if (!user || !session || user.accountStatus !== 'active') {
      clearRefreshCookie(response);
      return response.status(401).json({
        error: {
          code: 'INVALID_REFRESH',
          message: 'Your session has expired',
        },
      });
    }
    user.refreshSessions = user.refreshSessions.filter(
      (item) => item.tokenHash !== tokenHash,
    );
    const nextSession = await issueSession(user);
    setRefreshCookie(response, nextSession.refreshToken);
    response.json({
      accessToken: nextSession.accessToken,
      user: user.toPublic(),
    });
  } catch (error) {
    next(error);
  }
});

authRouter.post('/logout', async (request, response, next) => {
  try {
    const token = request.cookies?.[env.COOKIE_NAME] as string | undefined;
    if (token)
      await User.updateOne(
        { 'refreshSessions.tokenHash': hashToken(token) },
        { $pull: { refreshSessions: { tokenHash: hashToken(token) } } },
      );
    clearRefreshCookie(response);
    response.status(204).send();
  } catch (error) {
    next(error);
  }
});
authRouter.get('/me', authenticate, async (request, response, next) => {
  try {
    const user = await User.findById(request.auth!.userId);
    if (!user)
      return response.status(401).json({
        error: {
          code: 'UNAUTHENTICATED',
          message: 'Authentication is required',
        },
      });
    response.json({ user: user.toPublic() });
  } catch (error) {
    next(error);
  }
});
authRouter.get(
  '/buyer-check',
  authenticate,
  authorize('buyer'),
  (_request, response) => response.json({ allowed: true }),
);
authRouter.get(
  '/supplier-check',
  authenticate,
  authorize('supplier'),
  (_request, response) => response.json({ allowed: true }),
);

authRouter.post('/recovery', async (request, response, next) => {
  try {
    const { email } = parse(emailSchema, request.body);
    const user = await User.findOne({ email });
    if (user) {
      const token = createOpaqueToken();
      user.resetTokenHash = hashToken(token);
      user.resetExpiresAt = new Date(Date.now() + 3_600_000);
      await user.save();
      if (env.NODE_ENV === 'development')
        response.setHeader('X-Development-Reset-Token', token);
    }
    response.json({
      message:
        'If an account exists, password reset instructions have been prepared',
    });
  } catch (error) {
    if (error instanceof ZodError)
      return response.status(422).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Enter a valid email address',
          fields: fieldErrors(error),
        },
      });
    next(error);
  }
});
authRouter.post('/reset-password', async (request, response, next) => {
  try {
    const input = parse(resetSchema, request.body);
    const user = await User.findOne({
      resetTokenHash: hashToken(input.token),
    }).select(
      '+resetTokenHash +resetExpiresAt +refreshSessions +refreshSessions.tokenHash',
    );
    if (!user || !user.resetExpiresAt || user.resetExpiresAt <= new Date())
      return response.status(400).json({
        error: {
          code: 'INVALID_TOKEN',
          message: 'This reset link is invalid or expired',
        },
      });
    user.passwordHash = await bcrypt.hash(input.password, 12);
    user.resetTokenHash = undefined;
    user.resetExpiresAt = undefined;
    user.refreshSessions = [];
    await user.save();
    response.json({ message: 'Password updated' });
  } catch (error) {
    if (error instanceof ZodError)
      return response.status(422).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Please correct the highlighted fields',
          fields: fieldErrors(error),
        },
      });
    next(error);
  }
});
