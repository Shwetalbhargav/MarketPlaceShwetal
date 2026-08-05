import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { authApi } from './api';
import { AuthContext, type AuthValue } from './auth-context';
import type { AuthUser } from './auth.types';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const markOnboardingComplete = useCallback(() => {
    setUser((current) =>
      current ? { ...current, onboardingComplete: true } : current,
    );
  }, []);
  useEffect(() => {
    let active = true;
    authApi
      .restore()
      .then((value) => {
        if (active) setUser(value);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  const value = useMemo<AuthValue>(
    () => ({
      user,
      loading,
      login: async (email, password) => {
        const next = await authApi.login({ email, password });
        setUser(next);
        return next;
      },
      logout: async () => {
        await authApi.logout();
        setUser(null);
      },
      markOnboardingComplete,
    }),
    [user, loading, markOnboardingComplete],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
