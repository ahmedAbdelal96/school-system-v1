import { useMemo } from "react";
import { useAuthState } from "@/stores/auth-store";

/**
 * User Roles - أدوار المستخدمين
 */
export type UserRole = "OWNER" | "RECEPTION" | "STAFF" | "ACCOUNTANT" | "SUPER_ADMIN";

/**
 * Permissions Map - صلاحيات كل دور
 */
export const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  SUPER_ADMIN: [
    // كل الصلاحيات
    "*",
  ],
  OWNER: [
    // الحجوزات
    "bookings:view",
    "bookings:create",
    "bookings:update",
    "bookings:delete",
    "bookings:confirm",
    "bookings:cancel",
    
    // العملاء
    "clients:view",
    "clients:create",
    "clients:update",
    "clients:delete",
    
    // الخدمات
    "services:view",
    "services:create",
    "services:update",
    "services:delete",
    
    // الموظفين
    "staff:view",
    "staff:create",
    "staff:update",
    "staff:delete",
    
    // التقارير
    "reports:view",
    "reports:export",
    
    // الإعدادات
    "settings:view",
    "settings:update",
    
    // المحاسبة
    "accounting:view",
    "accounting:create",
    "accounting:update",
  ],
  
  RECEPTION: [
    // الحجوزات
    "bookings:view",
    "bookings:create",
    "bookings:update",
    "bookings:confirm",
    "bookings:cancel",
    
    // العملاء
    "clients:view",
    "clients:create",
    "clients:update",
    
    // الخدمات (قراءة فقط)
    "services:view",
    
    // الموظفين (قراءة فقط)
    "staff:view",
  ],
  
  ACCOUNTANT: [
    // الحجوزات (قراءة فقط)
    "bookings:view",
    
    // العملاء (قراءة فقط)
    "clients:view",
    
    // التقارير
    "reports:view",
    "reports:export",
    
    // المحاسبة
    "accounting:view",
    "accounting:create",
    "accounting:update",
    
    // الإعدادات (قراءة فقط)
    "settings:view",
  ],
  
  STAFF: [
    // الحجوزات (الخاصة به فقط)
    "bookings:view:own",
    "bookings:update:own",
    
    // العملاء (قراءة فقط)
    "clients:view",
    
    // الخدمات (قراءة فقط)
    "services:view",
  ],
};

/**
 * Hook للتحقق من الصلاحيات
 */
export function usePermission() {
  const { user } = useAuthState();
  const userRole = user?.role as UserRole | undefined;

  /**
   * التحقق من صلاحية واحدة
   */
  const hasPermission = useMemo(() => {
    return (permission: string): boolean => {
      if (!userRole) return false;

      const permissions = ROLE_PERMISSIONS[userRole];

      // SUPER_ADMIN له كل الصلاحيات
      if (permissions.includes("*")) return true;

      // التحقق من الصلاحية المحددة
      return permissions.includes(permission);
    };
  }, [userRole]);

  /**
   * التحقق من عدة صلاحيات (يحتاج كلها)
   */
  const hasAllPermissions = useMemo(() => {
    return (permissions: string[]): boolean => {
      return permissions.every((permission) => hasPermission(permission));
    };
  }, [hasPermission]);

  /**
   * التحقق من عدة صلاحيات (يحتاج واحدة فقط)
   */
  const hasAnyPermission = useMemo(() => {
    return (permissions: string[]): boolean => {
      return permissions.some((permission) => hasPermission(permission));
    };
  }, [hasPermission]);

  /**
   * التحقق من الدور مباشرة
   */
  const hasRole = useMemo(() => {
    return (roles: UserRole | UserRole[]): boolean => {
      if (!userRole) return false;
      const rolesArray = Array.isArray(roles) ? roles : [roles];
      return rolesArray.includes(userRole);
    };
  }, [userRole]);

  return {
    hasPermission,
    hasAllPermissions,
    hasAnyPermission,
    hasRole,
    userRole,
  };
}

/**
 * Hook للتحقق من إمكانية الوصول
 */
export function useCanAccess(permission: string | string[]) {
  const { hasPermission, hasAnyPermission } = usePermission();

  return useMemo(() => {
    if (Array.isArray(permission)) {
      return hasAnyPermission(permission);
    }
    return hasPermission(permission);
  }, [permission, hasPermission, hasAnyPermission]);
}

/**
 * تصدير الصلاحيات للاستخدام خارج React
 */
export function checkPermission(userRole: UserRole | undefined, permission: string): boolean {
  if (!userRole) return false;

  const permissions = ROLE_PERMISSIONS[userRole];

  if (permissions.includes("*")) return true;

  return permissions.includes(permission);
}
