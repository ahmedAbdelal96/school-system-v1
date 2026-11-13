import PermissionList from '@/features/permissions/components/PermissionList/PermissionList';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function Page({ params }: PageProps) {
  const { locale } = await params;
  return <PermissionList locale={locale} />;
}
