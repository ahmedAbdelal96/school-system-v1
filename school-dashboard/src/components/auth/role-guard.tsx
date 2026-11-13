'use client';

import { ReactNode } from 'react';
import { useAuthStore } from '@/stores/auth-store';

interface RoleGuardProps {
  children: ReactNode;
  allowedRoles: string[];
  fallback?: ReactNode;
}

export function RoleGuard({ children, allowedRoles, fallback = null }: RoleGuardProps) {
  const user = useAuthStore((state) => state.user);
  const roles = user?.roles || [];
  const isAllowed = roles.some((role) => allowedRoles.includes(String(role)));

  if (!isAllowed) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
