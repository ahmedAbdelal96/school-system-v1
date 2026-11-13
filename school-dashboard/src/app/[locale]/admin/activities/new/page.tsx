import { ActivityForm } from '@/features/activities/components/ActivityForm/ActivityForm';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function Page({ params }: PageProps) {
  const resolvedParams = await params;
  const { locale } = resolvedParams;

  return (
      <div className="max-w-3xl mx-auto py-6">
        <ActivityForm locale={locale} />
      </div>
  );
}
