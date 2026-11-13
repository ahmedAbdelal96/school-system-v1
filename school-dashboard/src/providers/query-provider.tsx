/**
 * Smart School Dashboard - React Query Provider
 * إعداد React Query للتطبيق مع معالجة الأخطاء
 */

"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { useState, useCallback, ReactNode } from "react";
import { toast } from "sonner";
import { TIME } from "@/lib/api/hooks/config";

interface QueryProviderProps {
  children: ReactNode;
}

// معالجة الأخطاء العامة
function handleQueryError(error: unknown) {
  const message = getErrorMessage(error);

  // لا نعرض toast للأخطاء الخاصة بالمصادقة (سيتم معالجتها بشكل منفصل)
  if (isAuthError(error)) {
    return;
  }

  toast.error(message);
}

// استخراج رسالة الخطأ
function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === "object" && error !== null) {
    const err = error as { message?: string; error?: string };
    return err.message || err.error || "حدث خطأ غير متوقع";
  }
  return "حدث خطأ غير متوقع";
}

// التحقق من خطأ المصادقة
function isAuthError(error: unknown): boolean {
  if (typeof error === "object" && error !== null) {
    const err = error as { status?: number; statusCode?: number };
    return err.status === 401 || err.statusCode === 401;
  }
  return false;
}

// تحديد عدد المحاولات حسب نوع الخطأ
function shouldRetry(failureCount: number, error: unknown): boolean {
  // لا نعيد المحاولة لأخطاء المصادقة أو الصلاحيات
  if (typeof error === "object" && error !== null) {
    const err = error as { status?: number; statusCode?: number };
    const status = err.status || err.statusCode;
    if (status === 401 || status === 403 || status === 404) {
      return false;
    }
  }
  // أقصى 2 محاولات
  return failureCount < 2;
}

export function QueryProvider({ children }: QueryProviderProps) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // الـ Stale time الافتراضي - دقيقة واحدة
            staleTime: TIME.MINUTE,
            // الـ GC time - 5 دقائق
            gcTime: 5 * TIME.MINUTE,
            // إعادة المحاولة الذكية
            retry: shouldRetry,
            // تأخير إعادة المحاولة
            retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
            // عدم إعادة الجلب عند focus في الـ production
            refetchOnWindowFocus: process.env.NODE_ENV === "development",
            // إعادة الجلب عند إعادة الاتصال
            refetchOnReconnect: true,
            // لا نجلب البيانات تلقائياً إذا كان الـ component غير مرئي
            refetchOnMount: true,
            // معالجة الخطأ العامة
            throwOnError: false,
          },
          mutations: {
            // إعادة المحاولة مرة واحدة
            retry: 1,
            // معالجة الخطأ للـ mutations
            onError: handleQueryError,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      {/* DevTools فقط في Development */}
      {process.env.NODE_ENV === "development" && (
        <ReactQueryDevtools initialIsOpen={false} position="bottom" />
      )}
    </QueryClientProvider>
  );
}

// تصدير QueryClient للاستخدام خارج React
export { QueryClient };
