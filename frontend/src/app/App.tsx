import { useCallback, useEffect, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../features/auth/AuthContext';
import {
  AccessRestrictedPage,
  AccountStatusPage,
  CreateAccountPage,
  RecoveryPage,
  ResetPasswordPage,
  SessionExpiredPage,
  SignInPage,
  VerificationPendingPage,
  VerifyEmailPage,
} from '../features/auth/AuthPages';
import {
  BuyerRoute,
  ProtectedRoute,
  SupplierRoute,
} from '../features/auth/guards';
import { OnboardingPage, ProfilePage } from '../features/profiles/ProfilePages';
import {
  InventoryPage,
  ProductFormPage,
  ProductManagementPage,
  SupplierDashboard,
} from '../features/products/ProductPages';
import {
  MarketplaceLandingPage,
  MarketplacePage,
  ProductDetailPage,
} from '../features/marketplace/MarketplacePages';
import { useAuth } from '../features/auth/auth-context';
import { commerceApi } from '../features/commerce/commerce.api';
import {
  CartPage,
  CheckoutPage,
  OrderConfirmationPage,
} from '../features/commerce/CommercePages';
import {
  BuyerOrderDetailPage,
  BuyerOrdersPage,
  SupplierOrderDetailPage,
  SupplierOrdersPage,
} from '../features/commerce/OrderManagementPages';
import { AssistantPanel } from '../features/assistant/AssistantPanel';

function CartLink() {
  const { user } = useAuth();
  const [count, setCount] = useState(0);
  const load = useCallback(() => {
    if (user?.role === 'buyer' && user.onboardingComplete)
      commerceApi
        .cart()
        .then(({ cart }) => setCount(cart.lines.length))
        .catch(() => undefined);
  }, [user]);
  useEffect(() => {
    load();
    window.addEventListener('cart:changed', load);
    return () => window.removeEventListener('cart:changed', load);
  }, [load]);
  return user?.role === 'buyer' && user.onboardingComplete ? (
    <Link to="/cart">Cart ({count})</Link>
  ) : null;
}

function OrderLinks() {
  const { user } = useAuth();
  if (!user?.onboardingComplete) return null;
  return user.role === 'buyer' ? (
    <Link to="/orders">Orders</Link>
  ) : (
    <Link to="/supplier/orders">Orders</Link>
  );
}

export function App() {
  return (
    <AuthProvider>
      <div className="flex min-h-screen min-w-0 flex-col bg-surface text-ink">
        <a
          href="#main-content"
          className="sr-only z-50 bg-white p-3 focus:not-sr-only focus:absolute focus:left-4 focus:top-4"
        >
          Skip to content
        </a>
        <header className="border-b border-forest/10 bg-white">
          <nav
            aria-label="Primary navigation"
            className="mx-auto flex w-full max-w-content items-center justify-between px-4 py-5 sm:px-6"
          >
            <Link
              to="/"
              className="font-display text-2xl font-bold text-forest"
            >
              FabricFlow
            </Link>
            <div className="flex items-center gap-4 text-sm font-semibold text-forest/70">
              <Link to="/marketplace">Marketplace</Link>
              <OrderLinks />
              <CartLink />
              <Link to="/sign-in">Sign in</Link>
            </div>
          </nav>
        </header>
        <Routes>
          <Route path="/" element={<MarketplaceLandingPage />} />
          <Route path="/marketplace" element={<MarketplacePage />} />
          <Route path="/fabrics/:slug" element={<ProductDetailPage />} />
          <Route
            path="/cart"
            element={
              <BuyerRoute>
                <CartPage />
              </BuyerRoute>
            }
          />
          <Route
            path="/checkout"
            element={
              <BuyerRoute>
                <CheckoutPage />
              </BuyerRoute>
            }
          />
          <Route
            path="/orders/:orderNumber/confirmed"
            element={
              <BuyerRoute>
                <OrderConfirmationPage />
              </BuyerRoute>
            }
          />
          <Route path="/orders" element={<BuyerRoute><BuyerOrdersPage /></BuyerRoute>} />
          <Route path="/orders/:orderNumber" element={<BuyerRoute><BuyerOrderDetailPage /></BuyerRoute>} />
          <Route path="/sign-in" element={<SignInPage />} />
          <Route path="/create-account" element={<CreateAccountPage />} />
          <Route path="/account-recovery" element={<RecoveryPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route
            path="/verification-pending"
            element={<VerificationPendingPage />}
          />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/account-status" element={<AccountStatusPage />} />
          <Route path="/access-restricted" element={<AccessRestrictedPage />} />
          <Route path="/session-expired" element={<SessionExpiredPage />} />
          <Route
            path="/onboarding"
            element={
              <ProtectedRoute>
                <OnboardingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute requireOnboarding>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/buyer"
            element={
              <BuyerRoute>
                <MarketplacePage />
              </BuyerRoute>
            }
          />
          <Route
            path="/supplier"
            element={
              <SupplierRoute>
                <SupplierDashboard />
              </SupplierRoute>
            }
          />
          <Route
            path="/supplier/products"
            element={
              <SupplierRoute>
                <ProductManagementPage />
              </SupplierRoute>
            }
          />
          <Route
            path="/supplier/products/new"
            element={
              <SupplierRoute>
                <ProductFormPage />
              </SupplierRoute>
            }
          />
          <Route
            path="/supplier/products/:id/edit"
            element={
              <SupplierRoute>
                <ProductFormPage />
              </SupplierRoute>
            }
          />
          <Route
            path="/supplier/inventory"
            element={
              <SupplierRoute>
                <InventoryPage />
              </SupplierRoute>
            }
          />
          <Route path="/supplier/orders" element={<SupplierRoute><SupplierOrdersPage /></SupplierRoute>} />
          <Route path="/supplier/orders/:orderNumber" element={<SupplierRoute><SupplierOrderDetailPage /></SupplierRoute>} />
          <Route path="*" element={<SessionExpiredPage />} />
        </Routes>
        <AssistantPanel />
        <footer className="border-t border-forest/10 px-4 py-5 text-center text-sm text-ink/65">
          Built for the fabric trade.
        </footer>
      </div>
    </AuthProvider>
  );
}
