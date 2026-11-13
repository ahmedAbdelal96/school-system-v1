"use client";

import { ReactNode, useEffect } from "react";
import { useRouter } from "next/navigation";
import { usePermission, UserRole } from "@/hooks/usePermission";

/**
 * Protected Component - إخفاء/إظهار محتوى حسب الصلاحيات
 */
interface ProtectedProps {
  children: ReactNode;
  permission?: string | string[];
  role?: UserRole | UserRole[];
  requireAll?: boolean; // للصلاحيات المتعددة: true = يحتاج كلها، false = يحتاج واحدة فقط
  fallback?: ReactNode; // محتوى بديل إذا لم يكن لديه صلاحية
}

export function Protected({
  children,
  permission,
  role,
  requireAll = false,
  fallback = null,
}: ProtectedProps) {
  const { hasPermission, hasAllPermissions, hasAnyPermission, hasRole } = usePermission();

  // التحقق من الدور
  if (role) {
    if (!hasRole(role)) {
      return <>{fallback}</>;
    }
  }

  // التحقق من الصلاحيات
  if (permission) {
    const permissions = Array.isArray(permission) ? permission : [permission];

    const hasAccess = requireAll
      ? hasAllPermissions(permissions)
      : hasAnyPermission(permissions);

    if (!hasAccess) {
      return <>{fallback}</>;
    }
  }

  return <>{children}</>;
}

/**
 * ProtectedRoute - لحماية صفحة كاملة
 */
interface ProtectedRouteProps {
  children: ReactNode;
  permission?: string | string[];
  role?: UserRole | UserRole[];
  fallback?: ReactNode;
  redirectTo?: string;
}

export function ProtectedRoute({
  children,
  permission,
  role,
  fallback,
  redirectTo,
}: ProtectedRouteProps) {
  const { hasPermission, hasAnyPermission, hasRole } = usePermission();
  const router = useRouter();
  const roleDenied = Boolean(role && !hasRole(role));
  const permissionDenied = Boolean(
    permission && !hasAnyPermission(Array.isArray(permission) ? permission : [permission]),
  );
  const denied = roleDenied || permissionDenied;

  useEffect(() => {
    if (denied && redirectTo) router.replace(redirectTo);
  }, [denied, redirectTo, router]);

  // التحقق من الدور
  if (role && !hasRole(role)) {
    if (redirectTo) {
      return null;
    }
    return (
      <>{fallback || <UnauthorizedPage />}</>
    );
  }

  // التحقق من الصلاحيات
  if (permission) {
    const permissions = Array.isArray(permission) ? permission : [permission];
    const hasAccess = hasAnyPermission(permissions);

    if (!hasAccess) {
      if (redirectTo) {
        return null;
      }
      return (
        <>{fallback || <UnauthorizedPage />}</>
      );
    }
  }

  return <>{children}</>;
}

/**
 * Unauthorized Page - صفحة عدم الصلاحية
 */
function UnauthorizedPage() {
  return (
    <div className="flex min-h-[400px] flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md text-center">
        {/* Icon */}
        <div className="mb-6 flex justify-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-yellow-100 dark:bg-yellow-900/20">
            <svg
              className="h-8 w-8 text-yellow-600 dark:text-yellow-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
              />
            </svg>
          </div>
        </div>

        {/* Title */}
        <h2 className="mb-3 text-2xl font-bold text-gray-900 dark:text-white">
          غير مصرح لك بالدخول
        </h2>

        {/* Description */}
        <p className="mb-8 text-gray-600 dark:text-gray-400">
          ليس لديك الصلاحية للوصول إلى هذه الصفحة. يرجى التواصل مع المسؤول إذا كنت
          تعتقد أنه يجب أن يكون لديك صلاحية الوصول.
        </p>

        {/* Action */}
        <button
          onClick={() => window.history.back()}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-primary/90"
        >
          <svg
            className="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M10 19l-7-7m0 0l7-7m-7 7h18"
            />
          </svg>
          العودة للخلف
        </button>
      </div>
    </div>
  );
}
