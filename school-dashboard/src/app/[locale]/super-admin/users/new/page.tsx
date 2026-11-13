import { UserForm } from '@/features/users/components/UserForm/UserForm';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function Page({ params }: PageProps) {
  const { locale } = await params;
  return <UserForm locale={locale} />;
}
