import RoleList from '@/features/roles/components/RoleList/RoleList';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function Page({ params }: PageProps) {
  const { locale } = await params;
  return <RoleList locale={locale} />;
}
