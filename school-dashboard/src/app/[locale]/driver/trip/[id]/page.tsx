'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useTrip, useStartTrip } from '@/lib/api/hooks/use-transport';
import { useTransportSocket } from '@/features/transport/context/socket-context';
import { useOfflineQueue } from '@/features/transport/hooks/use-offline-queue';
import Button from '@/components/ui/button/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card/Card';
import Badge from '@/components/ui/badge/Badge';
import { Loader2, MapPin, Users, Wifi, WifiOff, Send } from 'lucide-react';
import { toast } from 'sonner';

// Mock Student Data for Simulator
const MOCK_STUDENTS = [
  { id: '1', name: 'Ahmed Ali', stopId: 'stop-1', status: 'PENDING' },
  { id: '2', name: 'Sara Mohamed', stopId: 'stop-1', status: 'PENDING' },
  { id: '3', name: 'Omar Khaled', stopId: 'stop-2', status: 'PENDING' },
];

export default function DriverTripPage() {
  const params = useParams();
  const tripId = params.id as string;
  // const t = useTranslations('transport'); // Commented out to avoid unused var if not used yet
  
  // Hooks
  const { data: trip, isLoading } = useTrip(tripId);
  const tripEntity = trip?.data;
  const startTripMutation = useStartTrip();
  const { joinTrip, leaveTrip, emitLocationUpdate, isConnected } = useTransportSocket();
  const { addToQueue, queue, sync, isSyncing } = useOfflineQueue();

  // Local State
  const [activeStudents, setActiveStudents] = useState(MOCK_STUDENTS);
  const [simulationActive, setSimulationActive] = useState(false);
  const [progress, setProgress] = useState(0);

  // Join Room on Mount
  useEffect(() => {
    if (tripId) {
      joinTrip(tripId);
      return () => leaveTrip(tripId);
    }
  }, [tripId, joinTrip, leaveTrip]);

  // Simulation Logic (Mock GPS)
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (simulationActive && tripId) {
      interval = setInterval(() => {
        setProgress(prev => {
          const next = prev + 1;
          if (next > 100) return 0; // Loop for demo
          
          // Emit fake location based on progress (Just varying lat/lng slightly)
          // Base Cairo: 30.0444, 31.2357
          const lat = 30.0444 + (next * 0.001);
          const lng = 31.2357 + (next * 0.001);
          
          emitLocationUpdate(tripId, { lat, lng });
          return next;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [simulationActive, tripId, emitLocationUpdate]);

  const handleStartTrip = () => {
    if (!tripEntity) return;
    startTripMutation.mutate({ routeId: tripEntity.routeId, busId: tripEntity.busId });
  };

  const handleStudentAction = (studentId: string, action: 'BOARDED' | 'ABSENT' | 'EXITED') => {
    // 1. Update Local UI (Optimistic)
    setActiveStudents(prev => prev.map(s => s.id === studentId ? { ...s, status: action } : s));

    // 2. Add to Offline Queue
    addToQueue({
      id: crypto.randomUUID(),
      tripId,
      studentId,
      stopId: 'unknown', // In real app, we get this from context
      action,
      timestamp: new Date().toISOString(),
      location: { lat: 30.0444, lng: 31.2357 }, // Use real GPS in real app
      synced: false
    });
    
    toast.success(`Marked as ${action}`);
  };

  if (isLoading) {
    return <div className="flex h-screen items-center justify-center"><Loader2 className="animate-spin h-8 w-8" /></div>;
  }

  if (!tripEntity) {
    return <div className="p-4">Trip not found</div>;
  }

  return (
    <div className="max-w-md mx-auto p-4 space-y-6 pb-20">
      {/* Header Status */}
      <div className="flex items-center justify-between">
        <div>
           <h1 className="text-xl font-bold">Trip #{tripEntity.id.substring(0, 8)}</h1>
           <p className="text-sm text-muted-foreground">{tripEntity.status}</p>
        </div>
        <div className="flex gap-2">
            {isConnected ? <Wifi className="text-green-500 h-5 w-5" /> : <WifiOff className="text-red-500 h-5 w-5" />}
             <Badge variant="solid" color={queue.length > 0 ? "error" : "light"}>
                Queue: {queue.length}
             </Badge>
        </div>
      </div>

      {/* Main Controls */}
      <Card>
        <CardContent className="pt-6 grid gap-4">
            {tripEntity.status === 'SCHEDULED' && (
                 <Button className="w-full" size="md" onClick={handleStartTrip} disabled={startTripMutation.isPending}>
                    {startTripMutation.isPending ? 'Starting...' : 'Start Trip ▶️'}
                 </Button>
            )}
            
            {/* GPS Simulator Toggle */}
            <div className="flex items-center justify-between border p-2 rounded">
                <div className="space-y-0.5">
                    <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">GPS Simulation</label>
                    <p className="text-xs text-muted-foreground">Broadcast fake location</p>
                </div>
                <input 
                    type="checkbox" 
                    className="h-4 w-4"
                    checked={simulationActive} 
                    onChange={(e) => setSimulationActive(e.target.checked)} 
                />
            </div>
            
             {simulationActive && (
                 <div className="space-y-2">
                    <div className="flex justify-between text-xs">
                        <span>Progress</span>
                        <span>{progress}%</span>
                    </div>
                    <input 
                        type="range" 
                        min="0" 
                        max="100" 
                        value={progress} 
                        className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer dark:bg-gray-700" 
                        disabled 
                    />
                 </div>
             )}
        </CardContent>
      </Card>

      {/* Student Manifest */}
      <div className="space-y-4">
        <h2 className="font-semibold flex items-center gap-2">
            <Users className="h-5 w-5" /> Student Manifest
        </h2>
        <div className="h-[400px] rounded-md border p-4 overflow-auto">
            <div className="space-y-4">
                {activeStudents.map(student => (
                    <Card key={student.id} className="overflow-hidden">
                        <div className="p-3 flex items-center justify-between bg-muted/50">
                             <span className="font-medium">{student.name}</span>
                             <Badge variant="light" color={student.status === 'BOARDED' ? 'success' : 'light'}>{student.status}</Badge>
                        </div>
                        <div className="p-2 flex gap-2">
                            <Button 
                                size="sm" 
                                variant="primary" // Changed to primary green logic via custom class or just primary
                                className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                                onClick={() => handleStudentAction(student.id, 'BOARDED')}
                                disabled={student.status === 'BOARDED'}
                            >
                                Board
                            </Button>
                             <Button 
                                size="sm" 
                                variant="outline" // Changed from destructive
                                className="flex-1 text-red-600 border-red-200 hover:bg-red-50"
                                onClick={() => handleStudentAction(student.id, 'ABSENT')}
                                disabled={student.status === 'ABSENT'}
                            >
                                Absent
                            </Button>
                        </div>
                    </Card>
                ))}
            </div>
        </div>
      </div>

      {/* Footer / Sync Action */}
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-background border-t">
          <Button className="w-full" variant="outline" onClick={sync} disabled={isSyncing || queue.length === 0}>
              {isSyncing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
              Sync Offline Data ({queue.length})
          </Button>
      </div>
    </div>
  );
}
