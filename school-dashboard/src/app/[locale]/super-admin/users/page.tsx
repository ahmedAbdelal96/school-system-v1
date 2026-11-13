import UserList from '@/features/users/components/UserList/UserList';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function Page({ params }: PageProps) {
  const { locale } = await params;
  return <UserList locale={locale} />;
}
