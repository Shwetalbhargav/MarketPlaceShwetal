import { useEffect, useState, type FormEvent } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import {
  AuthLayout,
  buttonClass,
  ErrorMessage,
  inputClass,
} from './AuthLayout';
import { useAuth } from './auth-context';
import { ApiError, authApi } from './api';
import type { UserRole } from './auth.types';

const messageOf = (error: unknown) =>
  error instanceof ApiError
    ? error.message
    : 'Something went wrong. Please try again.';

export function SignInPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const from = (location.state as { from?: string } | null)?.from;
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const user = await login(email, password);
      navigate(user.onboardingComplete ? (from && from !== '/sign-in' ? from : `/${user.role}`) : '/onboarding', {
        replace: true,
      });
    } catch (caught) {
      setPassword('');
      const apiError = caught as ApiError;
      if (apiError.code === 'VERIFICATION_REQUIRED')
        navigate('/verification-pending', { state: { email } });
      else if (apiError.code === 'ACCOUNT_DISABLED')
        navigate('/account-status');
      else setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthLayout
      eyebrow="Welcome back"
      title="Sign in to FabricFlow"
      description="Access your buyer or supplier workspace."
    >
      <div className="mb-5 rounded-lg bg-forest/5 p-4 text-sm text-ink/75">
        <strong className="block text-forest">One account, one role-specific workspace</strong>
        Sign in with a Buyer account for the Buyer dashboard, or a Supplier account for catalog, inventory, and fulfillment tools.
      </div>
      <form onSubmit={submit} className="space-y-5">
        <ErrorMessage message={error} />
        <label className="block font-semibold">
          Email
          <input
            className={inputClass}
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label className="block font-semibold">
          Password
          <input
            className={inputClass}
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        <button className={buttonClass} disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <div className="flex flex-wrap justify-between gap-3 text-sm">
          <Link
            to="/account-recovery"
            className="font-semibold text-forest underline"
          >
            Forgot password?
          </Link>
          <Link
            to="/create-account"
            className="font-semibold text-forest underline"
          >
            Create account
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
}

export function CreateAccountPage() {
  const navigate = useNavigate();
  const [role, setRole] = useState<UserRole>('buyer');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await authApi.register({ email, password, role });
      setPassword('');
      navigate('/verification-pending', {
        state: { email, token: result.developmentVerificationToken },
      });
    } catch (caught) {
      setPassword('');
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthLayout
      eyebrow="Join the marketplace"
      title="Create your account"
      description="Choose the workspace that matches how you use FabricFlow."
    >
      <form onSubmit={submit} className="space-y-5">
        <ErrorMessage message={error} />
        <fieldset>
          <legend className="font-semibold">Account type</legend>
          <div className="mt-2 flex gap-4">
            <label>
              <input
                type="radio"
                name="role"
                value="buyer"
                checked={role === 'buyer'}
                onChange={() => setRole('buyer')}
              />{' '}
              Buyer
            </label>
            <label>
              <input
                type="radio"
                name="role"
                value="supplier"
                checked={role === 'supplier'}
                onChange={() => setRole('supplier')}
              />{' '}
              Supplier
            </label>
          </div>
        </fieldset>
        <label className="block font-semibold">
          Email
          <input
            className={inputClass}
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label className="block font-semibold">
          Password
          <input
            className={inputClass}
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={12}
            required
          />
          <span className="mt-1 block text-xs font-normal text-ink/60">
            12+ characters with upper, lower, and number.
          </span>
        </label>
        <button className={buttonClass} disabled={busy}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthLayout>
  );
}

export function RecoveryPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      setMessage((await authApi.recover(email)).message);
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthLayout
      eyebrow="Account recovery"
      title="Reset your password"
      description="Enter your email and we’ll prepare reset instructions if an account exists."
    >
      <form onSubmit={submit} className="space-y-5">
        <ErrorMessage message={error} />
        {message && (
          <p
            role="status"
            className="rounded-lg bg-green-50 p-3 text-sm text-green-900"
          >
            {message}
          </p>
        )}
        <label className="block font-semibold">
          Email
          <input
            className={inputClass}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <button className={buttonClass} disabled={busy}>
          {busy ? 'Sending…' : 'Send reset instructions'}
        </button>
      </form>
    </AuthLayout>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const token = params.get('token');
    if (!token) return setError('This reset link is invalid or expired.');
    setBusy(true);
    setError('');
    try {
      await authApi.resetPassword(token, password);
      setPassword('');
      navigate('/sign-in', { replace: true });
    } catch (caught) {
      setPassword('');
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthLayout
      eyebrow="Account recovery"
      title="Choose a new password"
      description="Your new password will revoke every existing session."
    >
      <form onSubmit={submit} className="space-y-5">
        <ErrorMessage message={error} />
        <label className="block font-semibold">
          New password
          <input
            className={inputClass}
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={12}
            required
          />
        </label>
        <button className={buttonClass} disabled={busy}>
          {busy ? 'Updating…' : 'Update password'}
        </button>
      </form>
    </AuthLayout>
  );
}

export function VerificationPendingPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as { email?: string; token?: string } | null;
  async function verify() {
    if (state?.token) {
      await authApi.verify(state.token);
      navigate('/sign-in', { replace: true });
    }
  }
  return (
    <AuthLayout
      eyebrow="Email verification"
      title="Check your inbox"
      description={`We sent verification instructions${state?.email ? ` to ${state.email}` : ''}.`}
    >
      {state?.token && (
        <button className={buttonClass} onClick={verify}>
          Verify development account
        </button>
      )}
      <Link
        className="mt-4 block text-center font-semibold text-forest underline"
        to="/sign-in"
      >
        Return to sign in
      </Link>
    </AuthLayout>
  );
}

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const [status, setStatus] = useState('Verifying your email…');
  useEffect(() => {
    const token = params.get('token');
    if (!token) {
      setStatus('This verification link is invalid.');
      return;
    }
    authApi
      .verify(token)
      .then(() => setStatus('Email verified. You can now sign in.'))
      .catch((error) => setStatus(messageOf(error)));
  }, [params]);
  return (
    <AuthLayout
      eyebrow="Email verification"
      title="Verification status"
      description={status}
    >
      <Link className={buttonClass + ' block text-center'} to="/sign-in">
        Continue to sign in
      </Link>
    </AuthLayout>
  );
}
export const AccountStatusPage = () => (
  <AuthLayout
    eyebrow="Account status"
    title="Your account is unavailable"
    description="Your access is currently disabled. Contact FabricFlow support if you believe this is a mistake."
  >
    <Link className={buttonClass + ' block text-center'} to="/sign-in">
      Return to sign in
    </Link>
  </AuthLayout>
);
export const AccessRestrictedPage = () => (
  <AuthLayout
    eyebrow="Access restricted"
    title="This workspace is not available to your role"
    description="Return to your own workspace or sign in with an authorized account."
  >
    <Link className={buttonClass + ' block text-center'} to="/">
      Return home
    </Link>
  </AuthLayout>
);
export const SessionExpiredPage = () => (
  <AuthLayout
    eyebrow="Session expired"
    title="Please sign in again"
    description="For your security, your FabricFlow session has ended."
  >
    <Link className={buttonClass + ' block text-center'} to="/sign-in">
      Sign in again
    </Link>
  </AuthLayout>
);
