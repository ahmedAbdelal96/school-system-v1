/**
 * Auth React Query Hooks
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { authApi } from '../auth';
import { tokenManager } from '../http-client';
import { useAuthStore } from '@/stores/auth-store';
import type { LoginDto, ForceChangePasswordDto } from '@/types/auth';

interface MutationToastOptions {
  suppressSuccessToast?: boolean;
  suppressErrorToast?: boolean;
}

// Query Keys
export const authKeys = {
  all: ['auth'] as const,
  me: () => [...authKeys.all, 'me'] as const,
  sessions: () => [...authKeys.all, 'sessions'] as const,
};

// ============================================================================
// QUERIES
// ============================================================================

/**
 * Get current user (Me)
 */
export function useMe() {
  return useQuery({
    queryKey: authKeys.me(),
    queryFn: async () => {
      const response = await authApi.me();
      return response.data;
    },
    // Only fetch if we have a token
    enabled: tokenManager.isAuthenticated(),
    retry: 1,
  });
}

/**
 * Get active sessions
 */
export function useSessions() {
  return useQuery({
    queryKey: authKeys.sessions(),
    queryFn: async () => {
      const response = await authApi.getSessions();
      return response.data;
    },
  });
}

// ============================================================================
// MUTATIONS
// ============================================================================

/**
 * Login Mutation
 */
export function useLogin() {
  const t = useTranslations('auth');
  const router = useRouter();

  return useMutation({
    mutationFn: (data: LoginDto) => authApi.login(data),
    onSuccess: (response) => {
      const { accessToken, refreshToken, user } = response.data;
      
      // Store tokens and user
      tokenManager.setTokens(accessToken, refreshToken);
      tokenManager.setUser(user);
      
      // Set role cookie for middleware
      const Cookies = require('js-cookie');
      if (user.roles && user.roles.length > 0) {
        Cookies.set('school_user_role', user.roles[0], { path: '/' });
      }

      const mustChangePassword =
        Boolean((response.data as any)?.mustChangePassword) ||
        Boolean((response.data as any)?.user?.mustChangePassword);

      if (mustChangePassword) {
        router.push('/force-change-password');
        return;
      }
      
      toast.success(t('welcomeBack'));
      
      // Redirect based on role
      const role = user.roles[0];

      switch (role) {
        case 'Superadmin':
        case 'ITSupport':
          router.push('/super-admin/dashboard');
          break;
        case 'Admin':
        case 'Manager':
        case 'ITSchool':
        case 'Developer':
          router.push('/admin/dashboard');
          break;
        case 'Teacher':
          router.push('/teacher/homework'); // Temporary until dashboard comes back
          break;
        case 'Student':
          router.push('/student/homework'); // Temporary until dashboard comes back
          break;
        case 'Parent':
          router.push('/parent');
          break;
        case 'BusDriver':
          router.push('/driver');
          break;
        case 'Partner':
          router.push('/partner');
          break;
        case 'Guest':
          router.push('/guest');
          break;
        default:
          router.push('/dashboard');
      }
    },
    onError: (error: any) => {
      const message = error.response?.data?.message || t('loginError');
      toast.error(message);
    },
  });
}

/**
 * Logout Mutation
 */
export function useLogout() {
  const router = useRouter();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });

      if (!response.ok) {
        throw new Error('Failed to clear the authenticated session');
      }
    },
    onSuccess: () => {
      queryClient.clear();
      useAuthStore.getState().logout();
      tokenManager.clearAll();
      const Cookies = require('js-cookie');
      Cookies.remove('school_user_role');
      router.push('/signin');
    },
    onError: () => {
      // Force logout on error
      queryClient.clear();
      useAuthStore.getState().logout();
      tokenManager.clearAll();
      router.push('/signin');
    },
  });
}

/**
 * Force Change Password Mutation
 */
export function useForceChangePassword(options: MutationToastOptions = {}) {
  const t = useTranslations('auth');
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: ForceChangePasswordDto) => authApi.forceChangePassword(data),
    onSuccess: (response) => {
      const { accessToken, refreshToken } = response.data || {};
      if (accessToken) {
        tokenManager.setTokens(accessToken, refreshToken);
      }

      queryClient.invalidateQueries({ queryKey: authKeys.me() });

      if (!options.suppressSuccessToast) {
        toast.success(t('passwordChangedSuccess'));
      }
    },
    onError: (error: any) => {
      if (!options.suppressErrorToast) {
        toast.error(error.response?.data?.message || t('passwordChangeError'));
      }
    },
  });
}

/**
 * Switch Persona Mutation
 */
export function useSwitchPersona() {
  const queryClient = useQueryClient();
  const t = useTranslations('auth');

  return useMutation({
    mutationFn: (persona: string) => authApi.switchPersona({ persona }),
    onSuccess: (response) => {
      // Typically backend returns new tokens when switching persona?
      // If so, update them. If not, just invalidate 'me'.
      // Based on Controller, it calls switchPersona service.
      // Assuming it returns new AuthUserContext or tokens.
      // Let's assume standard response or refetch 'me'.
      
      // Update local storage user if returned
      // tokenManager.setUser(response.data.user);
      
      queryClient.invalidateQueries({ queryKey: authKeys.me() });
      toast.success(t('personaSwitched'));
      window.location.reload(); // Refresh to apply new permissions thoroughly
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Error switching persona');
    },
  });
}
