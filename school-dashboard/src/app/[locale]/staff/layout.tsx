'use client';

import DashboardLayout from '@/layout/DashboardLayout';
import { getNavigationByRole } from '@/config/navigation-items';

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return <DashboardLayout navigation={getNavigationByRole('Staff')} basePathPrefix="/staff">{children}</DashboardLayout>;
}
