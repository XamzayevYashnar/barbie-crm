import {
  CSRF_COOKIE_NAME,
  CSRF_HEADER_NAME,
  type ApiErrorResponse,
  type ApiSuccessResponse,
  type AuthSessionResponse,
} from '@bella/shared';
import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';

const API_BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api/v1';

// Access token is kept strictly in memory (never localStorage/sessionStorage).
let inMemoryAccessToken: string | null = null;
let refreshPromise: Promise<AuthSessionResponse | null> | null = null;
let onSessionLost: (() => void) | null = null;

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function setSessionLostHandler(handler: () => void): void {
  onSessionLost = handler;
}

export function readCookie(name: string): string | null {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]*)`));
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

export function getCsrfHeaders(): Record<string, string> {
  const token = readCookie(CSRF_COOKIE_NAME);
  return token ? { [CSRF_HEADER_NAME]: token } : {};
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

export async function refreshAuthSession(): Promise<AuthSessionResponse | null> {
  if (!readCookie(CSRF_COOKIE_NAME)) {
    setAccessToken(null);
    return null;
  }

  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = axios
    .post<ApiSuccessResponse<AuthSessionResponse>>(
      `${API_BASE_URL}/auth/refresh`,
      {},
      {
        withCredentials: true,
        headers: {
          'Content-Type': 'application/json',
          ...getCsrfHeaders(),
        },
      },
    )
    .then((res) => {
      const session = res.data.data;
      setAccessToken(session.accessToken);
      return session;
    })
    .catch(() => {
      setAccessToken(null);
      return null;
    })
    .finally(() => {
      refreshPromise = null;
    });

  return refreshPromise;
}

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (inMemoryAccessToken) {
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  if (config.url?.includes('/auth/refresh') || config.url?.includes('/auth/logout')) {
    const csrfHeaders = getCsrfHeaders();
    Object.entries(csrfHeaders).forEach(([key, value]) => {
      config.headers.set(key, value);
    });
  }
  return config;
});

interface RetryConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorResponse>) => {
    const original = error.config as RetryConfig | undefined;
    const status = error.response?.status;
    const url = original?.url ?? '';

    const isAuthEndpoint =
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/refresh') ||
      url.includes('/auth/logout') ||
      url.includes('/auth/forgot-password') ||
      url.includes('/auth/reset-password');

    if (status === 401 && original && !original._retry && !isAuthEndpoint) {
      original._retry = true;
      const session = await refreshAuthSession();
      if (session) {
        original.headers.Authorization = `Bearer ${session.accessToken}`;
        return api(original);
      }
      onSessionLost?.();
    }

    return Promise.reject(error);
  },
);

export function getApiErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError<ApiErrorResponse>(err)) {
    return err.response?.data?.error?.message ?? fallback;
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

export function getApiErrorCode(err: unknown): string | null {
  if (axios.isAxiosError<ApiErrorResponse>(err)) {
    return err.response?.data?.error?.code ?? null;
  }
  return null;
}
