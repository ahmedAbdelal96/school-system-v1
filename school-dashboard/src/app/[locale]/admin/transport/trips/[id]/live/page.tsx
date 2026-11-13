'use client';

import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { TripTrackingMap } from '@/features/transport/components/TripTracking/TripTrackingMap';
import { useTrip } from '@/lib/api/hooks/use-transport';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card/Card';
import { Skeleton } from '@/components/ui/skeleton';
import Badge from '@/components/ui/badge/Badge';
import { Clock, MapPin, User } from 'lucide-react';

export default function LiveTrackingPage() {
  const t = useTranslations('transport');
  const locale = useLocale();
  const params = useParams();
  const tripId = params.id as string;
  const { data: trip, isLoading } = useTrip(tripId);
  console.log("trip data ",trip);
  const tripEntity = trip?.data;

  const statusKey =
    tripEntity?.status === 'IN_PROGRESS'
      ? 'inProgress'
      : tripEntity?.status === 'SCHEDULED'
        ? 'scheduled'
        : tripEntity?.status === 'COMPLETED'
          ? 'completed'
          : tripEntity?.status === 'CANCELLED'
            ? 'cancelled'
            : 'delayed';

  if (isLoading) {
    return (
        <div className="grid gap-4 md:grid-cols-3">
             <Skeleton className="h-[400px] md:col-span-2" />
             <div className="space-y-4">
                <Skeleton className="h-32" />
                <Skeleton className="h-32" />
             </div>
        </div>
    );
  }

  if (!tripEntity) {
    return <div>{t('trips.live.tripNotFound')}</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">{t('trips.live.title')}</h1>
        <Badge variant="solid" color={tripEntity.status === 'IN_PROGRESS' ? 'success' : 'light'}>
            {t(`trips.status.${statusKey}`)}
        </Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {/* Main Map Area */}
        <div className="md:col-span-2">
            <TripTrackingMap tripId={tripId} />
        </div>

        {/* Info Sidebar */}
        <div className="space-y-4">
             <Card>
                <CardHeader>
                    <CardTitle className="text-sm font-medium">{t('trips.live.detailsTitle')}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-muted-foreground" />
                        <div className="text-sm">
                            <p className="text-muted-foreground">{t('trips.live.route')}</p>
                            <p className="font-medium">{tripEntity.routeId.substring(0,8)}...</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <User className="h-4 w-4 text-muted-foreground" />
                        <div className="text-sm">
                            <p className="text-muted-foreground">{t('trips.live.driver')}</p>
                            <p className="font-medium">{tripEntity.driverId.substring(0,8)}...</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        <div className="text-sm">
                            <p className="text-muted-foreground">{t('trips.live.startedAt')}</p>
                            <p className="font-medium">
                              {tripEntity.startTime
                                ? new Date(tripEntity.startTime).toLocaleTimeString(
                                    locale.startsWith('ar') ? 'ar-EG' : 'en-US',
                                  )
                                : t('trips.live.notStarted')}
                            </p>
                        </div>
                    </div>
                </CardContent>
             </Card>

             <Card>
                <CardHeader>
                    <CardTitle className="text-sm font-medium">{t('trips.live.stopsStatus')}</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="space-y-2">
                        {/* Mock Stops for visualization since trip might not have full stop details expanded yet */}
                        <div className="flex items-center justify-between text-sm">
                            <span>{t('trips.live.mockStops.schoolGate')}</span>
                            <Badge variant="light" color="success">{t('trips.live.visited')}</Badge>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                            <span>{t('trips.live.mockStops.mainSquare')}</span>
                            <Badge variant="light" color="light">{t('trips.live.pending')}</Badge>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                             <span>{t('trips.live.mockStops.cityCenter')}</span>
                            <Badge variant="light" color="light">{t('trips.live.pending')}</Badge>
                        </div>
                    </div>
                </CardContent>
             </Card>
        </div>
      </div>
    </div>
  );
}
