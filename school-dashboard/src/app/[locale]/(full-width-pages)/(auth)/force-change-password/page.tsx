import ForceChangePasswordForm from '@/features/auth/components/ForceChangePasswordForm';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Force Change Password | School Management System',
  description: 'Change temporary password before continuing',
};

export default function ForceChangePasswordPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12 dark:bg-gray-900 sm:px-6 lg:px-8">
      <ForceChangePasswordForm />
    </div>
  );
}

