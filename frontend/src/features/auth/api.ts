import type { ApiErrorShape, AuthUser, UserRole } from './auth.types';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api';
let accessToken: string | null = null;
let refreshRequest: Promise<boolean> | null = null;

export const getAccessToken = () => accessToken;

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

async function parseError(response: Response) {
  const body = (await response.json().catch(() => ({}))) as ApiErrorShape;
  return new ApiError(
    response.status,
    body.error?.code ?? 'REQUEST_FAILED',
    body.error?.message ?? 'The request could not be completed',
    body.error?.fields,
  );
}

async function refreshOnce() {
  refreshRequest ??= fetch(`${API_URL}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
  })
    .then(async (response) => {
      if (!response.ok) {
        accessToken = null;
        return false;
      }
      const body = (await response.json()) as { accessToken: string };
      accessToken = body.accessToken;
      return true;
    })
    .finally(() => {
      refreshRequest = null;
    });
  return refreshRequest;
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
  allowRefresh = true,
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set('Content-Type', 'application/json');
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });
  if (
    response.status === 401 &&
    allowRefresh &&
    path !== '/auth/refresh' &&
    (await refreshOnce())
  )
    return apiRequest<T>(path, init, false);
  if (!response.ok) {
    const error = await parseError(response);
    if (
      response.status === 401 &&
      path !== '/auth/refresh' &&
      (allowRefresh || headers.has('Authorization'))
    )
      window.dispatchEvent(new Event('auth:session-expired'));
    throw error;
  }
  return response.status === 204
    ? (undefined as T)
    : ((await response.json()) as T);
}

export const authApi = {
  register: (input: { email: string; password: string; role: UserRole }) =>
    apiRequest<{ user: AuthUser; developmentVerificationToken?: string }>(
      '/auth/register',
      { method: 'POST', body: JSON.stringify(input) },
      false,
    ),
  login: async (input: { email: string; password: string }) => {
    const result = await apiRequest<{ accessToken: string; user: AuthUser }>(
      '/auth/login',
      { method: 'POST', body: JSON.stringify(input) },
      false,
    );
    accessToken = result.accessToken;
    return result.user;
  },
  restore: async () => {
    if (!(await refreshOnce())) return null;
    return (await apiRequest<{ user: AuthUser }>('/auth/me', {}, false)).user;
  },
  logout: async () => {
    await apiRequest<void>('/auth/logout', { method: 'POST' }, false);
    accessToken = null;
  },
  recover: (email: string) =>
    apiRequest<{ message: string }>(
      '/auth/recovery',
      { method: 'POST', body: JSON.stringify({ email }) },
      false,
    ),
  resetPassword: (token: string, password: string) =>
    apiRequest<{ message: string }>(
      '/auth/reset-password',
      { method: 'POST', body: JSON.stringify({ token, password }) },
      false,
    ),
  verify: (token: string) =>
    apiRequest<{ user: AuthUser }>(
      '/auth/verify-email',
      { method: 'POST', body: JSON.stringify({ token }) },
      false,
    ),
};
