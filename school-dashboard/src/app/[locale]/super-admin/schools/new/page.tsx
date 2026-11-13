import { SchoolForm } from '@/features/schools/components/SchoolForm/SchoolForm';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function Page({ params }: PageProps) {
  const { locale } = await params;
  return <SchoolForm locale={locale} />;
}
