import ActivityList from '@/features/activities/components/ActivityList/ActivityList';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function Page({ params }: PageProps) {
  const resolvedParams = await params;
  const { locale } = resolvedParams;

  return <ActivityList locale={locale} />;
}
