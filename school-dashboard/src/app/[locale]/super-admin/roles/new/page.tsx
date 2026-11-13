import { RoleForm } from '@/features/roles/components/RoleForm/RoleForm';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function Page({ params }: PageProps) {
  const { locale } = await params;
  return <RoleForm locale={locale} />;
}
