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

function HomePage() {
  return (
    <main
      id="main-content"
      className="mx-auto flex w-full max-w-content flex-1 items-center px-4 py-16 sm:px-6 lg:px-10"
    >
      <section className="max-w-2xl">
        <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-terracotta">
          Textiles, thoughtfully sourced
        </p>
        <h1 className="font-display text-4xl font-bold leading-tight text-forest sm:text-5xl">
          The FabricFlow marketplace foundation is ready.
        </h1>
        <p className="mt-6 text-lg text-ink/75">
          Secure Buyer and Supplier access is now available.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            className="rounded-lg bg-forest px-5 py-3 font-semibold text-white"
            to="/sign-in"
          >
            Sign in
          </Link>
          <Link
            className="rounded-lg border border-forest px-5 py-3 font-semibold text-forest"
            to="/create-account"
          >
            Create account
          </Link>
        </div>
      </section>
    </main>
  );
}
const Workspace = ({ name }: { name: string }) => (
  <main
    id="main-content"
    className="mx-auto w-full max-w-content flex-1 px-4 py-16"
  >
    <h1 className="font-display text-4xl text-forest">{name} workspace</h1>
  </main>
);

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
            <span className="text-sm font-semibold text-forest/70">
              Marketplace
            </span>
          </nav>
        </header>
        <Routes>
          <Route path="/" element={<HomePage />} />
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
                <Workspace name="Buyer" />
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
          <Route path="*" element={<SessionExpiredPage />} />
        </Routes>
        <footer className="border-t border-forest/10 px-4 py-5 text-center text-sm text-ink/65">
          Built for the fabric trade.
        </footer>
      </div>
    </AuthProvider>
  );
}
