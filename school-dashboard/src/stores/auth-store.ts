/**
 * Auth Store (Zustand)
 * إدارة حالة المصادقة
 */

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { useMemo } from "react";

// ============================================
// Types
// ============================================

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  roles: string[];
  avatar?: string;
  [key: string]: any;
}

export interface AuthTenant {
  id: string;
  name: string;
  [key: string]: any;
}

interface AuthState {
  user: AuthUser | null;
  tenant: AuthTenant | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
}

interface AuthActions {
  setUser: (user: AuthUser | null) => void;
  setTenant: (tenant: AuthTenant | null) => void;
  setAuthenticated: (isAuthenticated: boolean) => void;
  setLoading: (isLoading: boolean) => void;
  setError: (error: string | null) => void;
  logout: () => void;
}

type AuthStore = AuthState & AuthActions;

// ============================================
// Initial State
// ============================================

const initialState: AuthState = {
  user: null,
  tenant: null,
  isAuthenticated: false,
  isLoading: false,
  error: null,
};

// ============================================
// Store
// ============================================

export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      ...initialState,

      setUser: (user) => {
        set({ user, isAuthenticated: !!user });
      },

      setTenant: (tenant) => {
        set({ tenant });
      },

      setAuthenticated: (isAuthenticated) => {
        set({ isAuthenticated });
      },

      setLoading: (isLoading) => {
        set({ isLoading });
      },

      setError: (error) => {
        set({ error });
      },

      logout: () => {
        set(initialState);
      },
    }),
    {
      name: "school-auth-storage",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        tenant: state.tenant,
        isAuthenticated: state.isAuthenticated,
      }),
      skipHydration: true,
    }
  )
);

// ============================================
// Selectors
// ============================================

export const selectUser = (state: AuthStore) => state.user;
export const selectTenant = (state: AuthStore) => state.tenant;
export const selectIsAuthenticated = (state: AuthStore) => state.isAuthenticated;
export const selectIsLoading = (state: AuthStore) => state.isLoading;
export const selectError = (state: AuthStore) => state.error;

export const selectSetUser = (state: AuthStore) => state.setUser;
export const selectSetTenant = (state: AuthStore) => state.setTenant;
export const selectLogout = (state: AuthStore) => state.logout;

// ============================================
// Helper Hooks
// ============================================

export function useAuthState() {
  const user = useAuthStore(selectUser);
  const tenant = useAuthStore(selectTenant);
  const isAuthenticated = useAuthStore(selectIsAuthenticated);
  const isLoading = useAuthStore(selectIsLoading);
  const error = useAuthStore(selectError);

  return useMemo(
    () => ({
      user,
      tenant,
      isAuthenticated,
      isLoading,
      error,
    }),
    [user, tenant, isAuthenticated, isLoading, error]
  );
}

export function useAuthActions() {
  const setUser = useAuthStore(selectSetUser);
  const setTenant = useAuthStore(selectSetTenant);
  const logout = useAuthStore(selectLogout);

  return useMemo(
    () => ({
      setUser,
      setTenant,
      logout,
    }),
    [setUser, setTenant, logout]
  );
}
