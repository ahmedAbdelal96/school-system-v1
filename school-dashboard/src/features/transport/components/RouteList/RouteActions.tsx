'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Edit, Play } from 'lucide-react';
import { RouteEntity } from '@/types/transport';
import { useStartTrip } from '@/lib/api/hooks/use-transport';
import { toast } from 'sonner';
import { DataTableActionButton } from '@/components/ui/data-table/DataTableActionButton';

interface RouteActionsProps {
  route: RouteEntity;
  locale: string;
}

export function RouteActions({ route, locale }: RouteActionsProps) {
  const t = useTranslations('transport');
  const common = useTranslations('common');
  const router = useRouter();
  const startTripMutation = useStartTrip();

  const handleStartTrip = async () => {
    if (!route.busId) {
      toast.error(t('errors.noDefaultBus'));
      return;
    }

    try {
      const result = await startTripMutation.mutateAsync({
        routeId: route.id,
        busId: route.busId,
      });
      
      const tripId = (result as any).data?.id || (result as any).id;
      
      if (typeof tripId === 'string' && tripId.trim().length > 0) {
          // Keep admin flow inside admin transport area to avoid role-based redirects.
          router.push(`/${locale}/admin/transport/trips/${tripId}/live`);
      } else {
          toast.error("Could not Retrieve Trip ID");
      }
    } catch (error) {
      console.error('Failed to start trip:', error);
    }
  };

  return (
    <div className="flex items-center justify-center gap-2">
      <DataTableActionButton
        label={t('trips.startTrip')}
        tone="success"
        icon={<Play className="h-4 w-4" />}
        onClick={handleStartTrip}
        disabled={startTripMutation.isPending}
      />
      <DataTableActionButton
        label={common('actions.edit')}
        icon={<Edit className="h-4 w-4" />}
        onClick={() => router.push(`/${locale}/admin/transport/routes/${route.id}/edit`)}
      />
    </div>
  );
}
