'use client';

import { useParams } from 'next/navigation';
import { RouteForm } from '@/features/transport/components/RouteForm/RouteForm';
import { useRoute } from '@/lib/api/hooks/use-transport';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardHeader } from '@/components/ui/card';

export default function EditRoutePage() {
  const params = useParams();
  const id = params.id as string;
  const { data: route, isLoading } = useRoute(id);
  const routeEntity = route?.data;

  if (isLoading) {
    return (
      <Card>
         <CardHeader>
           <Skeleton className="h-8 w-[200px]" />
        </CardHeader>
        <CardContent>
           <div className="space-y-4">
             <Skeleton className="h-10 w-full" />
             <Skeleton className="h-10 w-full" />
             <Skeleton className="h-40 w-full" />
           </div>
        </CardContent>
      </Card>
    );
  }

  if (!routeEntity) {
    return <div>Route not found</div>;
  }

  return <RouteForm initialData={routeEntity} isEdit />;
}
