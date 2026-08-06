import { Router } from 'express';
import mongoose, { type Model } from 'mongoose';
import { ZodError, type ZodType } from 'zod';
import { City, State } from 'country-state-city';
import { authenticate } from '../auth/auth.middleware.js';
import { User } from '../auth/user.model.js';
import {
  BuyerProfile,
  SupplierProfile,
  type BuyerProfileDocument,
  type SupplierProfileDocument,
} from './profile.models.js';
import {
  buyerProfilePatchSchema,
  buyerProfileSchema,
  onboardingRequestSchema,
  supplierProfilePatchSchema,
  supplierProfileSchema,
} from './profile.schemas.js';

export const profileRouter = Router();
profileRouter.use(authenticate);

profileRouter.get('/locations/india/states', (_request, response) => {
  response.setHeader('Cache-Control', 'private, max-age=86400');
  response.json({ states: State.getStatesOfCountry('IN').map(({ isoCode, name }) => ({ code: isoCode, name })) });
});
profileRouter.get('/locations/india/cities', (request, response) => {
  const stateCode = String(request.query.state ?? '').toUpperCase();
  const valid = State.getStatesOfCountry('IN').some((state) => state.isoCode === stateCode);
  if (!valid) return response.status(422).json({ error: { code: 'INVALID_STATE', message: 'Choose a valid Indian state or union territory' } });
  response.setHeader('Cache-Control', 'private, max-age=86400');
  response.json({ cities: City.getCitiesOfState('IN', stateCode).map(({ name }) => name) });
});

const fields = (error: ZodError) =>
  Object.fromEntries(
    error.issues.map((issue) => [
      issue.path.join('.') || 'profile',
      issue.message,
    ]),
  );
const validationResponse = (
  response: import('express').Response,
  error: ZodError,
) =>
  response.status(422).json({
    error: {
      code: 'VALIDATION_ERROR',
      message: 'Please correct the highlighted fields',
      fields: fields(error),
    },
  });
type AnyProfile = BuyerProfileDocument | SupplierProfileDocument;
interface ProfileConfig {
  Model: Model<AnyProfile>;
  full: ZodType<Record<string, unknown>>;
  patch: ZodType<Record<string, unknown>>;
}
const configFor = (role: 'buyer' | 'supplier'): ProfileConfig =>
  role === 'buyer'
    ? {
        Model: BuyerProfile as unknown as Model<AnyProfile>,
        full: buyerProfileSchema,
        patch: buyerProfilePatchSchema,
      }
    : {
        Model: SupplierProfile as unknown as Model<AnyProfile>,
        full: supplierProfileSchema,
        patch: supplierProfilePatchSchema,
      };

profileRouter.get('/onboarding', async (request, response, next) => {
  try {
    const config = configFor(request.auth!.role);
    const profile = await config.Model.findOne({
      userId: request.auth!.userId,
    }).lean();
    const user = await User.findById(request.auth!.userId).select(
      'onboardingComplete',
    );
    response.json({
      role: request.auth!.role,
      complete: user?.onboardingComplete ?? false,
      profile: profile ?? null,
    });
  } catch (error) {
    next(error);
  }
});

profileRouter.put('/onboarding', async (request, response, next) => {
  try {
    const input = onboardingRequestSchema.parse(request.body);
    const config = configFor(request.auth!.role);
    const profileData = (input.complete ? config.full : config.patch).parse(
      input.profile,
    ) as Record<string, unknown>;
    if (!input.complete) {
      const profile = await config.Model.findOneAndUpdate(
        { userId: request.auth!.userId },
        { $set: profileData, $setOnInsert: { userId: request.auth!.userId } },
        { new: true, upsert: true, runValidators: true },
      ).lean();
      return response.json({
        role: request.auth!.role,
        complete: false,
        profile,
      });
    }
    const session = await mongoose.startSession();
    let profile: unknown;
    try {
      await session.withTransaction(async () => {
        profile = await config.Model.findOneAndUpdate(
          { userId: request.auth!.userId },
          {
            $set: { ...profileData, completedAt: new Date() },
            $setOnInsert: { userId: request.auth!.userId },
          },
          { new: true, upsert: true, runValidators: true, session },
        ).lean();
        await User.updateOne(
          { _id: request.auth!.userId, role: request.auth!.role },
          { $set: { onboardingComplete: true } },
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
    response.json({ role: request.auth!.role, complete: true, profile });
  } catch (error) {
    if (error instanceof ZodError) return validationResponse(response, error);
    next(error);
  }
});

profileRouter.get('/me', async (request, response, next) => {
  try {
    const config = configFor(request.auth!.role);
    const profile = await config.Model.findOne({
      userId: request.auth!.userId,
    }).lean();
    if (!profile)
      return response.status(404).json({
        error: {
          code: 'PROFILE_NOT_FOUND',
          message: 'Complete onboarding to create your profile',
        },
      });
    response.json({ role: request.auth!.role, profile });
  } catch (error) {
    next(error);
  }
});
profileRouter.put('/me', async (request, response, next) => {
  try {
    const config = configFor(request.auth!.role);
    const updates = config.patch.parse(request.body) as Record<string, unknown>;
    const user = await User.findById(request.auth!.userId).select(
      'onboardingComplete',
    );
    if (!user?.onboardingComplete)
      return response.status(404).json({
        error: {
          code: 'PROFILE_NOT_FOUND',
          message: 'Complete onboarding before editing your profile',
        },
      });
    const profile = await config.Model.findOneAndUpdate(
      { userId: request.auth!.userId },
      { $set: updates },
      { new: true, runValidators: true },
    ).lean();
    if (!profile)
      return response.status(404).json({
        error: {
          code: 'PROFILE_NOT_FOUND',
          message: 'Complete onboarding before editing your profile',
        },
      });
    response.json({ role: request.auth!.role, profile });
  } catch (error) {
    if (error instanceof ZodError) return validationResponse(response, error);
    next(error);
  }
});
