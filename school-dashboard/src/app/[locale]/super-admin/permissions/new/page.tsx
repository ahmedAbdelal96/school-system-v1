import { PermissionForm } from '@/features/permissions/components/PermissionForm/PermissionForm';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function Page({ params }: PageProps) {
  const { locale } = await params;
  return <PermissionForm locale={locale} />;
}
