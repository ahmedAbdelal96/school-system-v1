'use client';

import { useEffect, useState, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { useTransportSocket } from '@/features/transport/context/socket-context';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card/Card';
import Badge from '@/components/ui/badge/Badge';
import { Bus, Navigation } from 'lucide-react';
import { useTrip } from '@/lib/api/hooks/use-transport';

interface TripTrackingMapProps {
  tripId: string;
}

interface Location {
  lat: number;
  lng: number;
}

// Fixed Cairo Coordinates for Demo Scaling
// Top Left (North West): 30.0600, 31.2200
// Bottom Right (South East): 30.0300, 31.2600
const MAP_BOUNDS = {
  minLat: 30.0300,
  maxLat: 30.0600,
  minLng: 31.2200,
  maxLng: 31.2600,
};

export function TripTrackingMap({ tripId }: TripTrackingMapProps) {
  const t = useTranslations('transport');
  const { socket, joinTrip, leaveTrip } = useTransportSocket();
  const { data: trip } = useTrip(tripId);
  const tripEntity = trip?.data;
  
  const [currentLocation, setCurrentLocation] = useState<Location | null>(null);
  const [routePath, setRoutePath] = useState<Location[]>([]);
  const isConnected = Boolean(socket);

  useEffect(() => {
    if (!socket) return;

    joinTrip(tripId);

    const handleLocationUpdate = (data: { tripId: string; location: Location }) => {
      console.log('Location Update Received:', data);
      if (data.tripId === tripId) {
        setCurrentLocation(data.location);
        setRoutePath(prev => [...prev, data.location]);
      }
    };

    socket.on('driverLocationUpdate', handleLocationUpdate);
    // Also listen for generic update if naming differs
    socket.on('updateLocation', handleLocationUpdate); 

    return () => {
      socket.off('driverLocationUpdate', handleLocationUpdate);
      socket.off('updateLocation', handleLocationUpdate);
      leaveTrip(tripId);
    };
  }, [socket, tripId, joinTrip, leaveTrip]);

  // Helper to convert Lat/Lng to % for SVG
  const getPosition = (loc: Location) => {
    // Latitude (Y): Invert because Map Y goes up, Screen Y goes down
    const latPercent = (MAP_BOUNDS.maxLat - loc.lat) / (MAP_BOUNDS.maxLat - MAP_BOUNDS.minLat) * 100;
    // Longitude (X)
    const lngPercent = (loc.lng - MAP_BOUNDS.minLng) / (MAP_BOUNDS.maxLng - MAP_BOUNDS.minLng) * 100;
    
    // Clamp to 0-100 to stay in box
    return {
      x: Math.max(0, Math.min(100, lngPercent)),
      y: Math.max(0, Math.min(100, latPercent))
    };
  };

  const currPos = currentLocation ? getPosition(currentLocation) : null;

  return (
    <Card className="h-[600px] flex flex-col">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <div className="space-y-1">
            <CardTitle className="text-base font-medium">
                {t('trips.live.mapTitle', { id: tripId.substring(0, 8) })}
            </CardTitle>
            <div className="flex items-center text-xs text-muted-foreground">
                <span className={`inline-block w-2 h-2 rounded-full mr-2 ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
                {isConnected ? t('trips.live.socketConnected') : t('trips.live.connecting')}
            </div>
        </div>
        {currentLocation && (
            <Badge variant="light" color="primary">
                {currentLocation.lat.toFixed(4)}, {currentLocation.lng.toFixed(4)}
            </Badge>
        )}
      </CardHeader>
      
      <CardContent className="flex-1 relative bg-slate-50 dark:bg-slate-900 rounded-lg m-4 border overflow-hidden">
        {/* Mock Map Background Grid */}
        <div 
            className="absolute inset-0 opacity-10 pointer-events-none" 
            style={{ 
                backgroundImage: 'radial-gradient(circle, #808080 1px, transparent 1px)', 
                backgroundSize: '20px 20px' 
            }} 
        />
        
        {/* Placeholder Streets (Just for visual context) */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-20 stroke-slate-400">
             <line x1="10%" y1="10%" x2="90%" y2="90%" strokeWidth="4" />
             <line x1="20%" y1="80%" x2="80%" y2="20%" strokeWidth="4" />
             <path d="M 0 50 Q 50 0 100 50" fill="none" strokeWidth="4" />
        </svg>

        {/* Route Path Trail */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none">
            <polyline 
                points={routePath.map(loc => {
                    const pos = getPosition(loc);
                    return `${pos.x}%,${pos.y}%`;
                }).join(' ')}
                fill="none"
                stroke="blue"
                strokeWidth="2"
                strokeDasharray="4"
                className="opacity-50"
            />
        </svg>

        {/* Bus Marker */}
        {currPos && (
            <div 
                className="absolute transform -translate-x-1/2 -translate-y-1/2 transition-all duration-1000 ease-linear flex flex-col items-center"
                style={{ left: `${currPos.x}%`, top: `${currPos.y}%` }}
            >
                <div className="bg-primary text-primary-foreground p-2 rounded-full shadow-lg shadow-primary/20 animate-bounce-slow">
                    <Bus className="h-6 w-6" />
                </div>
                <div className="mt-1 bg-white dark:bg-black px-2 py-0.5 rounded text-[10px] shadow border font-bold">
                    {t('trips.live.busLabel')} {tripEntity?.busId ? '01' : '??'}
                </div>
            </div>
        )}

        {!currentLocation && (
            <div className="absolute inset-0 flex items-center justify-center text-muted-foreground flex-col gap-2">
                <Navigation className="h-10 w-10 opacity-20" />
                <p>{t('trips.live.waitingForSignal')}</p>
                <p className="text-xs max-w-xs text-center">
                    {t.rich('trips.live.hint', {
                      b: (chunks) => <b>{chunks}</b>,
                    })}
                </p>
            </div>
        )}
      </CardContent>
    </Card>
  );
}
