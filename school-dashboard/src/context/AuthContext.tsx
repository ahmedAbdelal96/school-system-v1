/**
 * Auth Context & Provider
 * إدارة حالة المصادقة في التطبيق
 */

"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useMe, useLogin, useLogout, authKeys } from "@/lib/api/hooks/use-auth";
import { tokenManager } from "@/lib/api/http-client";
import type { AuthUser as User } from "@/types/school";
import type { LoginDto as LoginRequest } from "@/types/auth";

// ==================== Types ====================

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  accessToken: string | null;
}

interface AuthTokens {
  accessToken: string;
  refreshToken?: string;
  tenantId?: string;
}

interface AuthContextValue extends AuthState {
  login: (credentials: LoginRequest) => Promise<void>;
  logout: () => Promise<void>;
  setTokens: (tokens: AuthTokens) => void;
  clearAuth: () => void;
}

// ==================== Constants ====================

// ==================== Context ====================

const AuthContext = createContext<AuthContextValue | null>(null);

// ==================== Provider ====================

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const queryClient = useQueryClient();
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);

  // جلب المستخدم الحالي
  const { data: me, isLoading: isUserLoading } = useMe();
  const user = me?.user ?? null;

  // Login mutation
  const loginMutation = useLogin();

  // Logout mutation
  const logoutMutation = useLogout();

  // تهيئة الـ Token من الـ Cookie عند التحميل
  useEffect(() => {
    const token = tokenManager.getAccessToken();
    if (token) {
      setAccessToken(token);
    }
    setIsInitialized(true);
  }, []);

  // حفظ الـ Tokens
  const setTokens = useCallback((tokens: AuthTokens) => {
    // حفظ Access Token
    tokenManager.setTokens(tokens.accessToken, tokens.refreshToken);
    setAccessToken(tokens.accessToken);

    // حفظ Tenant ID (إذا موجود)
    if (tokens.tenantId) {
      tokenManager.setTenantId(tokens.tenantId);
    }
  }, []);

  // مسح بيانات المصادقة
  const clearAuth = useCallback(() => {
    tokenManager.clearAll();
    setAccessToken(null);
    // مسح كل الـ cache
    queryClient.clear();
  }, [queryClient]);

  // تسجيل الدخول
  const login = useCallback(
    async (credentials: LoginRequest) => {
      const response = await loginMutation.mutateAsync(credentials);
      const authData = response.data;

      // حفظ الـ Tokens
      setTokens({
        accessToken: authData.accessToken,
        refreshToken: authData.refreshToken,
        tenantId: authData.user?.schoolId,
      });

      // تحديث بيانات المستخدم في الـ cache
      queryClient.setQueryData(authKeys.me(), { user: authData.user });
    },
    [loginMutation, setTokens, queryClient]
  );

  // تسجيل الخروج
  const logout = useCallback(async () => {
    try {
      await logoutMutation.mutateAsync();
    } catch {
      // تجاهل الأخطاء - نريد تسجيل الخروج على أي حال
    } finally {
      clearAuth();
    }
  }, [logoutMutation, clearAuth]);

  // حالة المصادقة
  const isAuthenticated = !!accessToken && !!user;
  const isLoading = !isInitialized || (!!accessToken && isUserLoading);

  const value: AuthContextValue = {
    user: user ?? null,
    isAuthenticated,
    isLoading,
    accessToken,
    login,
    logout,
    setTokens,
    clearAuth,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// ==================== Hook ====================

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

// ==================== Utilities ====================

/**
 * جلب الـ Access Token (للاستخدام خارج React)
 */
export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return tokenManager.getAccessToken() ?? null;
}

/**
 * جلب الـ Refresh Token (للاستخدام خارج React)
 */
export function getRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return tokenManager.getRefreshToken() ?? null;
}

/**
 * جلب الـ Tenant ID (للاستخدام خارج React)
 */
export function getTenantId(): string | null {
  if (typeof window === "undefined") return null;
  return tokenManager.getTenantId() ?? null;
}

/**
 * التحقق من وجود Token صالح (للاستخدام في middleware)
 */
export function hasValidToken(): boolean {
  return !!tokenManager.getAccessToken();
}

