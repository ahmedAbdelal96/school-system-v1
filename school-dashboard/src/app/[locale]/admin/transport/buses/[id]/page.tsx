'use client';

import { useParams } from 'next/navigation';
import { BusForm } from '@/features/transport/components/BusForm/BusForm';
import { useBus } from '@/lib/api/hooks/use-transport';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardHeader } from '@/components/ui/card';

export default function EditBusPage() {
  const params = useParams();
  const id = params.id as string;
  const { data: bus, isLoading } = useBus(id);
  const busEntity = bus?.data;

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
             <Skeleton className="h-10 w-full" />
           </div>
        </CardContent>
      </Card>
    );
  }

  if (!busEntity) {
    return <div>Bus not found</div>;
  }

  return <BusForm initialData={busEntity} isEdit />;
}
