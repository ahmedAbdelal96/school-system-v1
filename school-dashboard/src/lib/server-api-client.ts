/**
 * Server-side API Client
 * للاستخدام في Server Components و Server Actions فقط
 * 
 * هذا الـ client يقرأ الـ access token من cookies ويستخدمه في الـ requests
 */

import { getAccessToken, refreshAccessToken } from '@/lib/auth/server';
import { API_BASE_URL } from '@/config/api';

interface FetchOptions extends RequestInit {
  skipAuth?: boolean;
}

/**
 * Server-side fetch مع automatic token refresh
 * يستخدم في Server Components و Server Actions
 */
export async function serverFetch<T = any>(
  endpoint: string,
  options: FetchOptions = {}
): Promise<T> {
  const { skipAuth = false, headers = {}, ...restOptions } = options;

  // بناء الـ URL
  const url = endpoint.startsWith('http') 
    ? endpoint 
    : `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  // إضافة الـ access token إذا لم يكن skipAuth
  const requestHeaders = new Headers(headers);
  if (!requestHeaders.has('Content-Type')) {
    requestHeaders.set('Content-Type', 'application/json');
  }

  if (!skipAuth) {
    const accessToken = await getAccessToken();
    if (accessToken) {
      requestHeaders.set('Authorization', `Bearer ${accessToken}`);
    }
  }

  // إرسال الـ request
  let response = await fetch(url, {
    ...restOptions,
    headers: requestHeaders,
  });

  // إذا كان 401، نحاول refresh
  if (response.status === 401 && !skipAuth) {
    const refreshSuccess = await refreshAccessToken();
    
    if (refreshSuccess) {
      // إعادة المحاولة مع الـ token الجديد
      const newAccessToken = await getAccessToken();
      if (newAccessToken) {
        requestHeaders.set('Authorization', `Bearer ${newAccessToken}`);
      }
      
      response = await fetch(url, {
        ...restOptions,
        headers: requestHeaders,
      });
    } else {
      throw new Error('Unauthorized: Session expired');
    }
  }

  // معالجة الاستجابة
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `HTTP ${response.status}: ${response.statusText}`);
  }

  // إرجاع البيانات
  return response.json();
}

/**
 * Typed server fetch helpers
 */
export const serverApi = {
  get: <T = any>(endpoint: string, options?: FetchOptions) =>
    serverFetch<T>(endpoint, { ...options, method: 'GET' }),

  post: <T = any>(endpoint: string, data?: any, options?: FetchOptions) =>
    serverFetch<T>(endpoint, {
      ...options,
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    }),

  put: <T = any>(endpoint: string, data?: any, options?: FetchOptions) =>
    serverFetch<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    }),

  patch: <T = any>(endpoint: string, data?: any, options?: FetchOptions) =>
    serverFetch<T>(endpoint, {
      ...options,
      method: 'PATCH',
      body: data ? JSON.stringify(data) : undefined,
    }),

  delete: <T = any>(endpoint: string, options?: FetchOptions) =>
    serverFetch<T>(endpoint, { ...options, method: 'DELETE' }),
};
