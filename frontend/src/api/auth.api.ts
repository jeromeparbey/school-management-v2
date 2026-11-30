
import axios, {
  type AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from 'axios';

import {
  type AuthResponse,
  type ApiResponse,
  type User,
  type LoginPayload,
  type RegisterPayload,
  type VerifyOtpPayload,
  type ResendOtpPayload,
  type RefreshTokenPayload,
  type ForgotPasswordPayload,
  type ForgotPasswordResponse,
  type VerifyResetOtpPayload,
  type VerifyResetOtpResponse,
  type ResetPasswordPayload,
  type ChangePasswordPayload,
  type UpdateProfilePayload,
  type Tokens,
} from '../types/auth.types';

// ============================================
// CONFIGURATION API
// ============================================

const API_BASE_URL =
  import.meta.env.VITE_API_URL?.trim() || '/api/v1';

const PROACTIVE_REFRESH_INTERVAL_MS = 8 * 60 * 1000;

export const REDIRECT_AFTER_LOGIN_KEY = 'redirectAfterLogin';

// ============================================
// TYPES INTERNES
// ============================================

interface RetryConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

interface RefreshResponse {
  tokens: Tokens;
}

// ============================================
// INSTANCE AXIOS
// ============================================

export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

// ============================================
// GESTION DU TOKEN
// ============================================

const getAccessToken = (): string | null =>
  localStorage.getItem('accessToken');

const getRefreshToken = (): string | null =>
  localStorage.getItem('refreshToken');

const saveTokens = (tokens: Tokens): void => {
  localStorage.setItem('accessToken', tokens.accessToken);
  localStorage.setItem('refreshToken', tokens.refreshToken);
};

const clearTokens = (): void => {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
};

// ============================================
// INTERCEPTOR REQUEST
// ============================================

apiClient.interceptors.request.use((config) => {
  const token = getAccessToken();

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// ============================================
// DÉCONNEXION
// ============================================

const saveCurrentRoute = (): void => {
  const path = window.location.pathname + window.location.search;

  if (
    path &&
    path !== '/login' &&
    path !== '/register' &&
    !path.startsWith('/login?') &&
    !path.startsWith('/register?')
  ) {
    sessionStorage.setItem(REDIRECT_AFTER_LOGIN_KEY, path);
  }
};

let logoutInProgress = false;

const forceLogout = (): void => {
  if (logoutInProgress) return;

  logoutInProgress = true;

  clearTokens();

  stopProactiveRefresh();

  saveCurrentRoute();

  if (window.location.pathname !== '/login') {
    window.location.href = '/login';
  }
};

// ============================================
// REFRESH TOKEN CENTRALISÉ
// ============================================

let refreshPromise: Promise<string> | null = null;

const requestNewAccessToken = async (): Promise<string> => {
  const refreshToken = getRefreshToken();

  if (!refreshToken) {
    throw new Error('Refresh token absent');
  }

  const { data } = await axios.post<
    ApiResponse<RefreshResponse>
  >(
    `${API_BASE_URL}/auth/refresh`,
    { refreshToken },
    {
      withCredentials: true,
      timeout: 20000,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
    }
  );

  const tokens = data.data?.tokens;

  if (!tokens?.accessToken || !tokens?.refreshToken) {
    throw new Error('Réponse de refresh invalide');
  }

  saveTokens(tokens);

  return tokens.accessToken;
};

const refreshAccessToken = async (): Promise<string> => {
  if (!refreshPromise) {
    refreshPromise = requestNewAccessToken().finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
};

// ============================================
// INTERCEPTOR RESPONSE : GESTION DU 401
// ============================================

apiClient.interceptors.response.use(
  (response) => response,

  async (error: AxiosError) => {
    const originalRequest = error.config as RetryConfig | undefined;

    if (
      error.response?.status !== 401 ||
      !originalRequest ||
      originalRequest._retry
    ) {
      return Promise.reject(error);
    }

    // Ne jamais tenter de refresh sur les routes d'authentification.
    const requestUrl = originalRequest.url || '';

    if (
      requestUrl.includes('/auth/login') ||
      requestUrl.includes('/auth/register') ||
      requestUrl.includes('/auth/refresh') ||
      requestUrl.includes('/auth/verify-otp')
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      const newAccessToken = await refreshAccessToken();

      originalRequest.headers.Authorization =
        `Bearer ${newAccessToken}`;

      return apiClient(originalRequest);
    } catch (refreshError) {
      forceLogout();

      return Promise.reject(refreshError);
    }
  }
);

// ============================================
// REFRESH PROACTIF
// ============================================

let proactiveRefreshTimer: ReturnType<typeof setInterval> | null =
  null;

export const refreshTokenNow = async (): Promise<boolean> => {
  if (!getRefreshToken()) {
    return false;
  }

  try {
    await refreshAccessToken();
    return true;
  } catch {
    return false;
  }
};

export const startProactiveRefresh = (): void => {
  if (proactiveRefreshTimer) return;

  proactiveRefreshTimer = setInterval(async () => {
    if (!getRefreshToken()) {
      stopProactiveRefresh();
      return;
    }

    await refreshTokenNow();
  }, PROACTIVE_REFRESH_INTERVAL_MS);
};

export const stopProactiveRefresh = (): void => {
  if (proactiveRefreshTimer) {
    clearInterval(proactiveRefreshTimer);
    proactiveRefreshTimer = null;
  }
};

// ============================================
// SERVICE AUTH
// ============================================

export const authApi = {
  register: (payload: RegisterPayload) =>
    apiClient
      .post<ApiResponse<AuthResponse>>('/auth/register', payload)
      .then((r) => r.data),

  login: (payload: LoginPayload) =>
    apiClient
      .post<ApiResponse<AuthResponse>>('/auth/login', payload)
      .then((r) => r.data),

  verifyOtp: (payload: VerifyOtpPayload) =>
    apiClient
      .post<ApiResponse<AuthResponse>>('/auth/verify-otp', payload)
      .then((r) => r.data),

  resendOtp: (payload: ResendOtpPayload) =>
    apiClient
      .post<ApiResponse<null>>('/auth/resend-otp', payload)
      .then((r) => r.data),

  refresh: (payload: RefreshTokenPayload) =>
    apiClient
      .post<ApiResponse<RefreshResponse>>('/auth/refresh', payload)
      .then((r) => r.data),

  forgotPassword: (payload: ForgotPasswordPayload) =>
    apiClient
      .post<ApiResponse<ForgotPasswordResponse>>(
        '/auth/forgot-password',
        payload
      )
      .then((r) => r.data),

  verifyResetOtp: (payload: VerifyResetOtpPayload) =>
    apiClient
      .post<ApiResponse<VerifyResetOtpResponse>>(
        '/auth/verify-reset-otp',
        payload
      )
      .then((r) => r.data),

  resetPassword: (payload: ResetPasswordPayload) =>
    apiClient
      .post<ApiResponse<null>>('/auth/reset-password', payload)
      .then((r) => r.data),

  logout: async () => {
    try {
      return await apiClient
        .post<ApiResponse<null>>('/auth/logout')
        .then((r) => r.data);
    } finally {
      clearTokens();
      stopProactiveRefresh();
    }
  },

  me: () =>
    apiClient
      .get<ApiResponse<User | { user: User; etablissement: any }>>(
        '/auth/me'
      )
      .then((r) => r.data),

  updateProfile: (payload: UpdateProfilePayload) =>
    apiClient
      .put<ApiResponse<User>>('/auth/me', payload)
      .then((r) => r.data),

  changePassword: (payload: ChangePasswordPayload) =>
    apiClient
      .post<ApiResponse<null>>('/auth/change-password', payload)
      .then((r) => r.data),
};
