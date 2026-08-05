import type { RequestHandler } from 'express';
import { User } from '../auth/user.model.js';

export const requireOnboardedSupplier: RequestHandler = async (
  request,
  response,
  next,
) => {
  if (request.auth?.role !== 'supplier')
    return response
      .status(403)
      .json({
        error: {
          code: 'SUPPLIER_REQUIRED',
          message: 'Supplier access is required',
        },
      });
  const user = await User.findById(request.auth.userId).select(
    'onboardingComplete',
  );
  if (!user?.onboardingComplete)
    return response
      .status(403)
      .json({
        error: {
          code: 'ONBOARDING_REQUIRED',
          message: 'Complete Supplier onboarding first',
        },
      });
  next();
};
