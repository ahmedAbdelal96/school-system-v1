/**
 * Auth Context & Provider
 * سياق المصادقة للـ Client Components
 *
 * هذا الـ Context يوفر:
 * - حالة المستخدم الحالي
 * - functions لتسجيل الدخول/الخروج
 * - loading state
 *
 * ⚠️ الـ tokens لا تمر عبر الـ client - كل شيء يتم عبر Server Actions
 */

"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import { useRouter, usePathname } from "next/navigation";
import { useLocale } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/stores/auth-store";
import { tokenManager } from "@/lib/api/http-client";
import {
  loginAction,
  registerAction,
  logoutAction,
  getCurrentUserAction,
  type ActionResult,
} from "./actions";
import { DEFAULT_LOGIN_REDIRECT, LOGIN_PAGE } from "./constants";
import { resolveLoginRedirect } from "./redirect";

// ============================================
// Types
// ============================================

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  avatar?: string;
}

export interface AuthTenant {
  id: string;
  name: string;
  slug: string;
  logo?: string;
}

interface AuthContextValue {
  // State
  user: AuthUser | null;
  tenant: AuthTenant | null;
  isLoading: boolean;
  isAuthenticated: boolean;

  // Actions
  login: (
    email: string,
    password: string
  ) => Promise<ActionResult<{ user: AuthUser; tenant: AuthTenant }>>;
  register: (data: {
    salonName: string;
    slug: string;
    ownerName: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<ActionResult<{ user: AuthUser; tenant: AuthTenant }>>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

// ============================================
// Context
// ============================================

const AuthContext = createContext<AuthContextValue | null>(null);

// ============================================
// Provider
// ============================================

interface AuthProviderProps {
  children: ReactNode;
  /**
   * بيانات المستخدم الأولية (من Server Component)
   * لتجنب flash of unauthenticated content
   */
  initialUser?: AuthUser | null;
  initialTenant?: AuthTenant | null;
}

export function AuthProvider({
  children,
  initialUser = null,
  initialTenant = null,
}: AuthProviderProps) {
  const [user, setUser] = useState<AuthUser | null>(initialUser);
  const [tenant, setTenant] = useState<AuthTenant | null>(initialTenant);
  const [isLoading, setIsLoading] = useState(!initialUser);

  const router = useRouter();
  const pathname = usePathname();
  const locale = useLocale();
  const queryClient = useQueryClient();

  // ============================================
  // Load User on Mount (if not provided initially)
  // ============================================

  useEffect(() => {
    if (initialUser) {
      setIsLoading(false);
      return;
    }

    const loadUser = async () => {
      try {
        const result = await getCurrentUserAction();

        if (result.success && result.data) {
          setUser(result.data.user);
          setTenant(result.data.tenant);
        }
      } catch (error) {
        console.error("[Auth] Error loading user:", error);
      } finally {
        setIsLoading(false);
      }
    };

    loadUser();
  }, [initialUser]);

  // ============================================
  // Login
  // ============================================

  const login = useCallback(
    async (
      email: string,
      password: string
    ): Promise<ActionResult<{ user: AuthUser; tenant: AuthTenant }>> => {
      setIsLoading(true);

      try {
        const result = await loginAction({ email, password });

        if (result.success && result.data) {
          // Never retain the previous account's data when changing schools.
          queryClient.clear();
          useAuthStore.getState().logout();
          setUser(result.data.user);
          setTenant(result.data.tenant);

          if (result.data.user.mustChangePassword) {
            router.push("/force-change-password");
            router.refresh();
            return result as ActionResult<{ user: AuthUser; tenant: AuthTenant }>;
          }

          // Get callback URL or redirect to dashboard
          const searchParams = new URLSearchParams(window.location.search);
          const callbackUrl = searchParams.get("callbackUrl");
          const redirectUrl = resolveLoginRedirect(callbackUrl, locale);

          router.push(redirectUrl);
          router.refresh(); // Refresh server components
        }

        return result as ActionResult<{ user: AuthUser; tenant: AuthTenant }>;
      } finally {
        setIsLoading(false);
      }
    },
    [router, locale, queryClient]
  );

  // ============================================
  // Register
  // ============================================

  const register = useCallback(
    async (data: {
      salonName: string;
      slug: string;
      ownerName: string;
      email: string;
      phone: string;
      password: string;
    }): Promise<ActionResult<{ user: AuthUser; tenant: AuthTenant }>> => {
      setIsLoading(true);

      try {
        const result = await registerAction(data);

        if (result.success && result.data) {
          setUser(result.data.user);
          setTenant(result.data.tenant);

          // Redirect to dashboard after registration
          router.push(`/${locale}${DEFAULT_LOGIN_REDIRECT}`);
          router.refresh();
        }

        return result as ActionResult<{ user: AuthUser; tenant: AuthTenant }>;
      } finally {
        setIsLoading(false);
      }
    },
    [router, locale]
  );

  // ============================================
  // Logout
  // ============================================

  const logout = useCallback(async (): Promise<void> => {
    setIsLoading(true);

    try {
      await logoutAction();

      queryClient.clear();
      useAuthStore.getState().logout();
      tokenManager.clearAll();
      setUser(null);
      setTenant(null);

      // Redirect to login page
      router.push(`/${locale}${LOGIN_PAGE}`);
      router.refresh();
    } finally {
      setIsLoading(false);
    }
  }, [router, locale, queryClient]);

  // ============================================
  // Refresh User
  // ============================================

  const refreshUser = useCallback(async (): Promise<void> => {
    try {
      const result = await getCurrentUserAction();

      if (result.success && result.data) {
        setUser(result.data.user);
        setTenant(result.data.tenant);
      } else {
        setUser(null);
        setTenant(null);
      }
    } catch (error) {
      console.error("[Auth] Error refreshing user:", error);
    }
  }, []);

  // ============================================
  // Context Value
  // ============================================

  const value: AuthContextValue = {
    user,
    tenant,
    isLoading,
    isAuthenticated: !!user,
    login,
    register,
    logout,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// ============================================
// Hook
// ============================================

/**
 * Hook للوصول لـ Auth Context
 * يجب استخدامه داخل AuthProvider
 */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }

  return context;
}

// ============================================
// Higher Order Component for Protected Pages
// ============================================

/**
 * HOC لحماية الصفحات على مستوى الـ Client
 * ⚠️ هذا يوفر طبقة إضافية فوق الـ Middleware
 */
export function withAuth<P extends object>(
  WrappedComponent: React.ComponentType<P>
) {
  return function AuthenticatedComponent(props: P) {
    const { isAuthenticated, isLoading } = useAuth();
    const router = useRouter();
    const locale = useLocale();

    useEffect(() => {
      if (!isLoading && !isAuthenticated) {
        router.push(`/${locale}${LOGIN_PAGE}`);
      }
    }, [isAuthenticated, isLoading, router, locale]);

    if (isLoading) {
      return (
        <div className="flex items-center justify-center min-h-screen">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      );
    }

    if (!isAuthenticated) {
      return null;
    }

    return <WrappedComponent {...props} />;
  };
}
