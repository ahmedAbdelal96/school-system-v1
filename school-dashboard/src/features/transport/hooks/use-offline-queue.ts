'use client';

import { useState, useEffect, useCallback } from 'react';
import { TripLogEntity } from '@/types/transport';
import { transportApi } from '@/lib/api/transport';
import { toast } from 'sonner';

const QUEUE_KEY = 'transport-offline-queue';

export function useOfflineQueue() {
  const [queue, setQueue] = useState<TripLogEntity[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);

  // Load queue from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem(QUEUE_KEY);
    if (saved) {
      try {
        setQueue(JSON.parse(saved));
      } catch (e) {
        console.error('Failed to parse offline queue', e);
      }
    }
  }, []);

  // Save queue to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  }, [queue]);

  const addToQueue = useCallback((log: TripLogEntity) => {
    setQueue((prev) => [...prev, { ...log, synced: false }]);
  }, []);

  const removeFromQueue = useCallback((logId: string) => {
    setQueue((prev) => prev.filter((item) => item.id !== logId));
  }, []);

  const sync = useCallback(async () => {
    if (queue.length === 0) return;

    setIsSyncing(true);
    const logsToSync = queue.filter((log) => !log.synced);

    try {
      // We try to sync one by one or batch depending on API. 
      // The Plan said "Batch Sync" in API, checking transportApi...
      // transportApi.syncLogs(logs) exists.
      
      await transportApi.syncLogs(logsToSync);
      
      // If successful, clear the queue of these items
      // or mark them as synced if we want to keep history (but usually we clear queue)
      setQueue((prev) => prev.filter(qItem => !logsToSync.find(sItem => sItem.id === qItem.id)));
      
      toast.success(`Synced ${logsToSync.length} offline actions`);
    } catch (error) {
      console.error('Sync failed', error);
      toast.error('Sync failed. Will retry later.');
    } finally {
      setIsSyncing(false);
    }
  }, [queue]);

  // Auto-sync capability (e.g. when online)
  useEffect(() => {
    const handleOnline = () => sync();
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [sync]);

  return {
    queue,
    addToQueue,
    removeFromQueue,
    sync,
    isSyncing,
    pendingHostname: queue.length
  };
}
