import { lazy, Suspense, useCallback, useEffect, useState, type ComponentType } from 'react';
import { Link, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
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
import { useAuth } from '../features/auth/auth-context';
import { commerceApi } from '../features/commerce/commerce.api';
import { AssistantPanel } from '../features/assistant/AssistantPanel';
import { AppErrorBoundary, MaintenancePage, NotFoundPage, OfflinePage, SystemErrorPage, SystemSignals } from '../features/system/SystemPages';

const named = <T extends Record<string, unknown>, K extends keyof T>(loader: () => Promise<T>, key: K) => lazy(async () => ({ default: (await loader())[key] as ComponentType }));
const MarketplaceLandingPage = named(() => import('../features/marketplace/MarketplacePages'), 'MarketplaceLandingPage');
const MarketplacePage = named(() => import('../features/marketplace/MarketplacePages'), 'MarketplacePage');
const ProductDetailPage = named(() => import('../features/marketplace/MarketplacePages'), 'ProductDetailPage');
const OnboardingPage = named(() => import('../features/profiles/ProfilePages'), 'OnboardingPage');
const ProfilePage = named(() => import('../features/profiles/ProfilePages'), 'ProfilePage');
const SupplierDashboard = named(() => import('../features/products/ProductPages'), 'SupplierDashboard');
const ProductManagementPage = named(() => import('../features/products/ProductPages'), 'ProductManagementPage');
const ProductFormPage = named(() => import('../features/products/ProductPages'), 'ProductFormPage');
const InventoryPage = named(() => import('../features/products/ProductPages'), 'InventoryPage');
const CartPage = named(() => import('../features/commerce/CommercePages'), 'CartPage');
const CheckoutPage = named(() => import('../features/commerce/CommercePages'), 'CheckoutPage');
const OrderConfirmationPage = named(() => import('../features/commerce/CommercePages'), 'OrderConfirmationPage');
const BuyerOrdersPage = named(() => import('../features/commerce/OrderManagementPages'), 'BuyerOrdersPage');
const BuyerDashboardPage = named(() => import('../features/commerce/BuyerDashboardPage'), 'BuyerDashboardPage');
const BuyerOrderDetailPage = named(() => import('../features/commerce/OrderManagementPages'), 'BuyerOrderDetailPage');
const SupplierOrdersPage = named(() => import('../features/commerce/OrderManagementPages'), 'SupplierOrdersPage');
const SupplierOrderDetailPage = named(() => import('../features/commerce/OrderManagementPages'), 'SupplierOrderDetailPage');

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

function AccountNavigation() {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();
  if (loading) return null;
  if (!user) return <Link to="/sign-in">Sign in</Link>;
  const dashboard = user.role === 'buyer' ? '/buyer' : '/supplier';
  const orders = user.role === 'buyer' ? '/orders' : '/supplier/orders';
  return <>
    <span className="rounded-full bg-terracotta/10 px-3 py-1 text-xs font-bold uppercase tracking-wide text-terracotta">{user.role} account</span>
    <Link to={dashboard}>Dashboard</Link>
    <Link to="/profile">Profile settings</Link>
    <Link to={orders}>Orders</Link>
    <button className="font-semibold text-forest/70 underline" onClick={async () => { await logout(); navigate('/sign-in', { replace: true }); }}>Log out</button>
  </>;
}

export function App() {
  const location = useLocation();
  const maintenance = import.meta.env.VITE_MAINTENANCE_MODE === 'true';
  return (
    <AuthProvider>
      <AppErrorBoundary key={location.pathname}>
      <div className="flex min-h-screen min-w-0 flex-col overflow-x-clip bg-surface text-ink">
        <a
          href="#main-content"
          onClick={() =>
            requestAnimationFrame(() => {
              const main = document.getElementById('main-content');
              if (main) main.tabIndex = -1;
              main?.focus();
            })
          }
          className="sr-only z-50 bg-white p-3 focus:not-sr-only focus:absolute focus:left-4 focus:top-4"
        >
          Skip to content
        </a>
        <header className="border-b border-forest/10 bg-white">
          <nav
            aria-label="Primary navigation"
            className="mx-auto flex w-full max-w-content flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-5"
          >
            <Link
              to="/"
              className="font-display text-2xl font-bold text-forest"
            >
              FabricFlow
            </Link>
            <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-sm font-semibold text-forest/70">
              <Link to="/marketplace">Marketplace</Link>
              <CartLink />
              <AccountNavigation />
            </div>
          </nav>
        </header>
        <SystemSignals />
        {maintenance ? <MaintenancePage /> : <Suspense fallback={<main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-content flex-1 px-4 py-12" aria-live="polite"><div className="animate-pulse space-y-4" role="status" aria-label="Loading page"><div className="h-10 w-2/3 bg-forest/10" /><div className="h-5 w-full bg-forest/10" /><div className="h-64 w-full bg-forest/10" /></div></main>}>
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
          <Route path="/offline" element={<OfflinePage />} />
          <Route path="/system-error" element={<SystemErrorPage />} />
          <Route path="/maintenance" element={<MaintenancePage />} />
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
                <BuyerDashboardPage />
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
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        </Suspense>}
        <AssistantPanel />
        <footer className="border-t border-forest/10 px-4 py-5 text-center text-sm text-ink/65">
          Built for the fabric trade.
        </footer>
      </div>
      </AppErrorBoundary>
    </AuthProvider>
  );
}
