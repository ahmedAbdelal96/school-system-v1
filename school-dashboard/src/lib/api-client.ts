/**
 * Zayna Dashboard - API Client
 * عميل HTTP للاتصال بالـ Backend
 * 
 * ⚠️ هذا الملف يعمل في Client Components فقط
 * للـ Server Components، استخدم serverFetch من lib/server-api-client
 * 
 * الـ authentication يعتمد على HTTP-Only cookies التي تُرسل تلقائياً مع كل request
 */

import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { API_BASE_URL } from '@/config/api';

// إنشاء instance من Axios للـ Client Components
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000, // 30 seconds
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true, // ⚠️ CRITICAL: إرسال HTTP-Only cookies تلقائياً
});

// Request Interceptor - قراءة access token من cookie وإضافته للـ header
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    if (typeof window !== 'undefined') {
      // قراءة الـ access token من cookie (non-HTTP-only)
      const accessTokenCookie = document.cookie
        .split('; ')
        .find(row => row.startsWith('school_access_token='));
      
      if (accessTokenCookie && config.headers) {
        const token = accessTokenCookie.split('=')[1];
        config.headers['Authorization'] = `Bearer ${token}`;
      }
      
      // إضافة الـ Tenant ID من user_data cookie
      const userData = document.cookie
        .split('; ')
        .find(row => row.startsWith('school_user_data='));
      
      if (userData) {
        try {
          const data = JSON.parse(decodeURIComponent(userData.split('=')[1]));
          if (data.tenant?.id && config.headers) {
            config.headers['X-Tenant-ID'] = data.tenant.id;
          }
        } catch (e) {
          // Ignore parsing errors
        }
      }
    }
    
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response Interceptor - معالجة الأخطاء و token refresh
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
    
    // إذا كان الخطأ 401 (Unauthorized) - محاولة refresh token
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      
      try {
        // استدعاء API route للـ refresh (يتعامل مع cookies على السيرفر)
        const response = await fetch('/api/auth/refresh', {
          method: 'POST',
          credentials: 'include', // إرسال cookies
        });
        
        if (response.ok) {
          // تم تجديد الـ token بنجاح - إعادة المحاولة
          // الـ cookie الجديد تم تحديثه تلقائياً
          return apiClient(originalRequest);
        } else {
          // فشل الـ refresh - إعادة التوجيه لصفحة الدخول
          if (typeof window !== 'undefined') {
            window.location.href = '/signin';
          }
        }
      } catch (refreshError) {
        // فشل الـ refresh - إعادة التوجيه لصفحة الدخول
        console.error('[Auth] Refresh failed:', refreshError);
        if (typeof window !== 'undefined') {
          window.location.href = '/signin';
        }
      }
    }
    
    return Promise.reject(error);
  }
);

// Helper functions

/**
 * التحقق من وجود session
 * يقرأ من cookie (public)
 */
export const isAuthenticated = (): boolean => {
  if (typeof window === 'undefined') return false;
  
  // Check if user_data cookie exists
  const userData = document.cookie
    .split('; ')
    .find(row => row.startsWith('school_user_data='));
  
  return !!userData;
};

/**
 * الحصول على بيانات المستخدم من cookie (للـ UI فقط)
 */
export const getUserFromCookie = (): any | null => {
  if (typeof window === 'undefined') return null;
  
  const userData = document.cookie
    .split('; ')
    .find(row => row.startsWith('school_user_data='));
  
  if (!userData) return null;
  
  try {
    return JSON.parse(decodeURIComponent(userData.split('=')[1]));
  } catch {
    return null;
  }
};

/**
 * تسجيل الخروج - استدعاء API route
 */
export const logout = async (): Promise<void> => {
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
    });
    
    // إعادة التوجيه لصفحة الدخول
    if (typeof window !== 'undefined') {
      window.location.href = '/signin';
    }
  } catch (error) {
    console.error('[Auth] Logout error:', error);
    // حتى لو فشل، نعيد التوجيه
    if (typeof window !== 'undefined') {
      window.location.href = '/signin';
    }
  }
};

export default apiClient;
