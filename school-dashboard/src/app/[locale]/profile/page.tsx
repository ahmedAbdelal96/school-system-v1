import type { Metadata } from 'next';
import DashboardLayout from '@/layout/DashboardLayout';
import { getNavigationByRole } from '@/config/navigation-items';
import type { UserRole } from '@/types/school';
import { getUserData } from '@/lib/auth/server';
import AccountSecurityPage from '@/features/auth/components/AccountSecurityPage';

export const metadata: Metadata = {
  title: 'Account settings | School Management System',
};

export default async function ProfilePage() {
  const user = await getUserData();
  const role = (user?.role || 'Other') as UserRole;

  return (
    <DashboardLayout navigation={getNavigationByRole(role)}>
      <AccountSecurityPage />
    </DashboardLayout>
  );
}
