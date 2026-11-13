import { ActivityForm } from '@/features/activities/components/ActivityForm/ActivityForm';
import { activitiesApi } from '@/lib/api/activities';

interface PageProps {
  params: Promise<{ id: string; locale: string }>;
}

export default async function Page({ params }: PageProps) {
  const resolvedParams = await params;
  const { id, locale } = resolvedParams;
  
  // Fetch initial data
  // In a real server component we can fetch this directly
  let activity = null;
  try {
      const response = await activitiesApi.getById(id);
      // Check if response has data property or is the entity itself depending on client implementation
      // Based on client: return httpClient.get<ActivityEntity>(`${BASE_URL}/${id}`),
      // HttpClient usually returns { data: ... } but our client wrapper might return data directly or AxiosResponse
      // Let's assume standard usage, we might need to adjust based on http-client.ts
      activity = (response as any).data || response;
  } catch (e) {
      console.error("Failed to fetch activity", e);
  }

  if (!activity) {
      return <div>Activity not found</div>;
  }

  return (
      <div className="max-w-3xl mx-auto py-6">
        <ActivityForm locale={locale} initialData={activity} />
      </div>
  );
}
