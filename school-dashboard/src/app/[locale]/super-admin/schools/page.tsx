import SchoolList from '@/features/schools/components/SchoolList/SchoolList';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function Page({ params }: PageProps) {
  const { locale } = await params;
  return <SchoolList locale={locale} />;
}
