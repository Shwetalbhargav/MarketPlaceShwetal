import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './auth-context';
import type { UserRole } from './auth.types';

export function ProtectedRoute({
  children,
  role,
  requireOnboarding = false,
}: {
  children: ReactNode;
  role?: UserRole;
  requireOnboarding?: boolean;
}) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading)
    return (
      <main className="p-8" aria-live="polite">
        Checking your session…
      </main>
    );
  if (!user)
    return (
      <Navigate
        to="/sign-in"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  if (user.accountStatus !== 'active')
    return <Navigate to="/account-status" replace />;
  if (!user.verified) return <Navigate to="/verification-pending" replace />;
  if (role && user.role !== role)
    return <Navigate to="/access-restricted" replace />;
  if (requireOnboarding && !user.onboardingComplete)
    return <Navigate to="/onboarding" replace />;
  return children;
}

export const BuyerRoute = ({ children }: { children: ReactNode }) => (
  <ProtectedRoute role="buyer" requireOnboarding>
    {children}
  </ProtectedRoute>
);
export const SupplierRoute = ({ children }: { children: ReactNode }) => (
  <ProtectedRoute role="supplier" requireOnboarding>
    {children}
  </ProtectedRoute>
);
