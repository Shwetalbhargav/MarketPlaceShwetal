import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './auth-context';
import type { UserRole } from './auth.types';

export function ProtectedRoute({
  children,
  role,
}: {
  children: ReactNode;
  role?: UserRole;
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
  return children;
}

export const BuyerRoute = ({ children }: { children: ReactNode }) => (
  <ProtectedRoute role="buyer">{children}</ProtectedRoute>
);
export const SupplierRoute = ({ children }: { children: ReactNode }) => (
  <ProtectedRoute role="supplier">{children}</ProtectedRoute>
);
