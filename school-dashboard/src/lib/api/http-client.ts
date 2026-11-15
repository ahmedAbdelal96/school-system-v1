/**
 * HTTP Client for Zayna Dashboard
 * 
 * Professional Axios client with:
 * - Automatic token management (cookies)
 * - Request/response interceptors
 * - Token refresh handling
 * - Error handling
 * - Request logging in development
 */

import axios, {
  AxiosInstance,
  AxiosError,
  InternalAxiosRequestConfig,
  AxiosResponse,
} from "axios";
import Cookies from "js-cookie";
import { API_CONFIG, TOKEN_CONFIG } from "./config";

/**
 * Custom error type for API errors
 */
export interface ApiError {
  message: string;
  statusCode: number;
  error?: string;
  details?: Record<string, any>;
}

/**
 * An incorrect current password is a recoverable form error. Every other
 * 401 must use the normal refresh/re-authentication path.
 */
function isRecoverablePasswordCredentialError(
  error: AxiosError<ApiError>,
  request: InternalAxiosRequestConfig,
): boolean {
  if (error.response?.status !== 401) return false;

  const method = request.method?.toLowerCase();
  const url = request.url ?? "";
  const isPasswordMutation =
    (method === "patch" && /(?:^|\/)users\/me\/password(?:\?|$)/.test(url)) ||
    /(?:^|\/)auth\/force-change-password(?:\?|$)/.test(url);

  if (!isPasswordMutation) return false;

  const rawMessage = error.response?.data?.message;
  const messages = Array.isArray(rawMessage) ? rawMessage : [rawMessage];

  return messages.some(
    (message) =>
      typeof message === "string" &&
      message.trim().toLowerCase() === "current password is incorrect",
  );
}

/**
 * Create Axios instance
 */
const httpClient: AxiosInstance = axios.create({
  baseURL: API_CONFIG.baseURL,
  timeout: API_CONFIG.timeout,
  headers: API_CONFIG.headers,
});

/**
 * Sanitizes payloads before sending them to backend DTO validators.
 * - Trims string values
 * - Drops empty-string optional fields
 * - Removes undefined/null branches
 *
 * This avoids common 400 errors like "Invalid email format" when
 * frontend sends `email: ""` for optional fields.
 */
function sanitizeApiValue(value: unknown): unknown {
  if (value === null || value === undefined) return undefined;

  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length === 0 ? undefined : trimmed;
  }

  if (Array.isArray(value)) {
    const sanitizedItems = value
      .map((item) => sanitizeApiValue(item))
      .filter((item) => item !== undefined);
    return sanitizedItems;
  }

  // Skip special payload types (files/form/multipart)
  if (
    value instanceof Date ||
    value instanceof File ||
    value instanceof Blob ||
    value instanceof FormData
  ) {
    return value;
  }

  if (typeof value === "object") {
    const input = value as Record<string, unknown>;
    const output: Record<string, unknown> = {};

    for (const [key, child] of Object.entries(input)) {
      const sanitizedChild = sanitizeApiValue(child);
      if (sanitizedChild !== undefined) {
        output[key] = sanitizedChild;
      }
    }

    return Object.keys(output).length > 0 ? output : undefined;
  }

  return value;
}

function sanitizeRequestParams(params: unknown): unknown {
  if (!params || typeof params !== "object" || Array.isArray(params)) {
    return params;
  }

  const output: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(params as Record<string, unknown>)) {
    const sanitizedValue = sanitizeApiValue(value);
    if (sanitizedValue !== undefined) {
      output[key] = sanitizedValue;
    }
  }

  return output;
}

function normalizeUrlAndParams(
  url: string | undefined,
  params: unknown,
): { url: string | undefined; params: unknown } {
  if (!url || !url.includes("?")) {
    return { url, params };
  }

  const [baseUrl, queryString] = url.split("?", 2);
  const existing = new URLSearchParams(queryString || "");
  const incoming =
    params && typeof params === "object" && !Array.isArray(params)
      ? (params as Record<string, unknown>)
      : {};

  // Keep URL query values only when same key is not provided in params object.
  for (const [key, value] of existing.entries()) {
    if (incoming[key] !== undefined) continue;
    incoming[key] = value;
  }

  return { url: baseUrl, params: incoming };
}

/**
 * Request Interceptor
 */
httpClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const normalizedUrlParams = normalizeUrlAndParams(config.url, config.params);
    config.url = normalizedUrlParams.url as any;
    config.params = normalizedUrlParams.params as any;

    // Get access token from cookies
    const accessToken = Cookies.get(TOKEN_CONFIG.ACCESS_TOKEN_KEY);

    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }

    // Add tenant context
    const tenantId = Cookies.get(TOKEN_CONFIG.TENANT_ID_KEY);
    if (tenantId) {
      config.headers["X-Tenant-Id"] = tenantId;
    }

    // Add language preference (for backend i18n)
    const language = Cookies.get("preferred_language") || "ar";
    config.headers["x-lang"] = language;

    // Add request ID for tracing
    const requestId = `req_${Date.now()}_${Math.random().toString(36).substring(7)}`;
    config.headers["X-Request-Id"] = requestId;

    // Normalize outgoing query params to avoid sending empty invalid values.
    if (config.params) {
      config.params = sanitizeRequestParams(config.params) as any;
    }

    // Normalize JSON request bodies to match backend DTO expectations.
    const method = (config.method || "get").toLowerCase();
    const shouldSanitizeBody = ["post", "put", "patch", "delete"].includes(method);
    if (shouldSanitizeBody && config.data && !(config.data instanceof FormData)) {
      const sanitizedData = sanitizeApiValue(config.data);
      if (sanitizedData !== undefined) {
        config.data = sanitizedData as any;
      }
    }

    // Log request in development
    if (process.env.NODE_ENV === "development") {
      console.log(
        `🚀 [API] ${config.method?.toUpperCase()} ${config.url}`,
        config.params || config.data || ""
      );
    }

    return config;
  },
  (error: AxiosError) => {
    console.error("❌ [Request Error]", error);
    return Promise.reject(error);
  }
);

/**
 * Response Interceptor
 */
httpClient.interceptors.response.use(
  (response: AxiosResponse) => {
    // Log response in development
    if (process.env.NODE_ENV === "development") {
      console.log(
        `✅ [API] ${response.config.method?.toUpperCase()} ${response.config.url}`,
        response.status
      );
    }

    return response;
  },
  async (error: AxiosError<ApiError>) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & {
      _retry?: boolean;
    };

    // Log error in development
    if (process.env.NODE_ENV === "development") {
      console.error(
        `❌ [API Error] ${originalRequest?.method?.toUpperCase()} ${originalRequest?.url}`,
        {
          status: error.response?.status,
          message: error.response?.data?.message || error.message,
        }
      );
    }

    const isRecoverablePasswordError = isRecoverablePasswordCredentialError(
      error,
      originalRequest,
    );

    // Handle 401 Unauthorized - Token Refresh
    if (
      error.response?.status === 401 &&
      !isRecoverablePasswordError &&
      !originalRequest._retry
    ) {
      originalRequest._retry = true;

      try {
        const refreshToken = Cookies.get(TOKEN_CONFIG.REFRESH_TOKEN_KEY);

        if (!refreshToken) {
          handleLogout();
          return Promise.reject(error);
        }

        // Call refresh token endpoint
        const response = await axios.post(
          `${API_CONFIG.baseURL}/auth/refresh`,
          { refreshToken },
          { headers: { "Content-Type": "application/json" } }
        );

        // Extract tokens from response.data.data (backend returns nested structure)
        const { accessToken: newAccessToken, refreshToken: newRefreshToken } =
          response.data.data || response.data;

        // Store new tokens
        tokenManager.setTokens(newAccessToken, newRefreshToken);

        // Retry original request with new token
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        
        // Fix: If URL already contains query params, remove them from params object
        if (originalRequest.url && originalRequest.url.includes('?') && originalRequest.params) {
          // URL already has query string, so clear params to avoid duplication
          originalRequest.params = undefined;
        }
        
        return httpClient(originalRequest);
      } catch (refreshError) {
        handleLogout();
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

/**
 * Logout Handler
 */
function handleLogout(): void {
  tokenManager.clearAll();

  // Redirect to login page
  if (typeof window !== "undefined") {
    // Get current locale from URL
    const locale = window.location.pathname.split("/")[1] || "ar";
    window.location.href = `/${locale}/signin`;
  }
}

/**
 * Token Manager
 */
export const tokenManager = {
  /**
   * Set authentication tokens
   */
  setTokens(accessToken: string, refreshToken?: string): void {
    Cookies.set(TOKEN_CONFIG.ACCESS_TOKEN_KEY, accessToken, {
      expires: TOKEN_CONFIG.ACCESS_TOKEN_EXPIRY,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
    });

    if (refreshToken) {
      Cookies.set(TOKEN_CONFIG.REFRESH_TOKEN_KEY, refreshToken, {
        expires: TOKEN_CONFIG.REFRESH_TOKEN_EXPIRY,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
      });
    }
  },

  /**
   * Get access token
   */
  getAccessToken(): string | undefined {
    return Cookies.get(TOKEN_CONFIG.ACCESS_TOKEN_KEY);
  },

  /**
   * Get refresh token
   */
  getRefreshToken(): string | undefined {
    return Cookies.get(TOKEN_CONFIG.REFRESH_TOKEN_KEY);
  },

  /**
   * Set tenant context
   */
  setTenantId(tenantId: string): void {
    Cookies.set(TOKEN_CONFIG.TENANT_ID_KEY, tenantId, {
      expires: 365,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
    });
  },

  /**
   * Get tenant ID
   */
  getTenantId(): string | undefined {
    return Cookies.get(TOKEN_CONFIG.TENANT_ID_KEY);
  },

  /**
   * Set user data in localStorage
   */
  setUser(user: any): void {
    if (typeof window !== "undefined") {
      localStorage.setItem(TOKEN_CONFIG.USER_KEY, JSON.stringify(user));
    }
  },

  /**
   * Get user data
   */
  getUser<T = any>(): T | null {
    if (typeof window !== "undefined") {
      const user = localStorage.getItem(TOKEN_CONFIG.USER_KEY);
      return user ? JSON.parse(user) : null;
    }
    return null;
  },

  /**
   * Check if authenticated
   */
  isAuthenticated(): boolean {
    return !!Cookies.get(TOKEN_CONFIG.ACCESS_TOKEN_KEY);
  },

  /**
   * Clear all auth data
   */
  clearAll(): void {
    Cookies.remove(TOKEN_CONFIG.ACCESS_TOKEN_KEY);
    Cookies.remove(TOKEN_CONFIG.REFRESH_TOKEN_KEY);
    Cookies.remove(TOKEN_CONFIG.TENANT_ID_KEY);
    Cookies.remove(TOKEN_CONFIG.USER_ROLE_KEY);

    if (typeof window !== "undefined") {
      localStorage.removeItem(TOKEN_CONFIG.USER_KEY);
    }
  },

  /**
   * Logout
   */
  logout(): void {
    handleLogout();
  },
};

export default httpClient;
