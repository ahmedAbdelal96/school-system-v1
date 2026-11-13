import { ActivityDetails } from '@/features/activities/components/ActivityDetails/ActivityDetails';
import { activitiesApi } from '@/lib/api/activities';

interface PageProps {
  params: Promise<{ id: string; locale: string }>;
}

export default async function Page({ params }: PageProps) {
  const resolvedParams = await params;
  const { id, locale } = resolvedParams;
  
  let activity = null;
  try {
      const response = await activitiesApi.getById(id);
      activity = (response as any).data || response;
  } catch (e) {
      console.error("Failed to fetch activity", e);
  }

  if (!activity) {
      return <div>Activity not found</div>;
  }

  return (
      <div className="max-w-5xl mx-auto py-6">
        <ActivityDetails activity={activity} locale={locale} />
      </div>
  );
}
