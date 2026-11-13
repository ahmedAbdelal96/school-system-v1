'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useRef, startTransition } from 'react';
import { io, Socket } from 'socket.io-client';
import { tokenManager } from '@/lib/api/http-client';
import { API_CONFIG } from '@/lib/api/config';
import { toast } from 'sonner';

interface TransportSocketContextType {
  socket: Socket | null;
  isConnected: boolean;
  joinTrip: (tripId: string) => void;
  leaveTrip: (tripId: string) => void;
  emitLocationUpdate: (tripId: string, location: { lat: number; lng: number }) => void;
}

const TransportSocketContext = createContext<TransportSocketContextType | undefined>(undefined);

export function TransportSocketProvider({ children }: { children: React.ReactNode }) {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const activeTripRef = useRef<string | null>(null);

  useEffect(() => {
    const token = tokenManager.getAccessToken();
    
    // We assume the socket server is at the same base URL or configured specifically
    // Ideally API_CONFIG.baseURL should be the base for socket too, typically stripping /api
    // For now, let's assume it's relative or we use a specific env. 
    // If API_CONFIG.baseURL is like 'http://localhost:3000/api', we might want 'http://localhost:3000'
    const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:8000'; 

    const newSocket = io(socketUrl, {
      auth: {
        token: `Bearer ${token}`,
      },
      autoConnect: false, // Wait until we explicitly connect or use effect
      transports: ['websocket'],
    });

    newSocket.on('connect', () => {
      console.log('Transport Socket Connected');
      setIsConnected(true);
      // Re-join trip if we were in one (reconnection logic)
      if (activeTripRef.current) {
        newSocket.emit('joinTrip', { tripId: activeTripRef.current });
      }
    });

    newSocket.on('disconnect', () => {
      console.log('Transport Socket Disconnected');
      setIsConnected(false);
    });

    newSocket.on('connect_error', (err) => {
      console.error('Socket Connection Error', err);
      // toast.error('Real-time connection failed');
    });

    startTransition(() => setSocket(newSocket));

    // Initial connect
    if (token) {
        newSocket.connect();
    }

    return () => {
      newSocket.disconnect();
    };
  }, []);

  const joinTrip = useCallback((tripId: string) => {
    if (socket && socket.connected) {
      socket.emit('joinTrip', { tripId });
      activeTripRef.current = tripId;
      console.log(`Joined trip room: ${tripId}`);
    }
  }, [socket]);

  const leaveTrip = useCallback((tripId: string) => {
    if (socket && socket.connected) {
      socket.emit('leaveTrip', { tripId });
      activeTripRef.current = null;
      console.log(`Left trip room: ${tripId}`);
    }
  }, [socket]);

  const emitLocationUpdate = useCallback((tripId: string, location: { lat: number; lng: number }) => {
    if (socket && socket.connected) {
      socket.emit('updateLocation', { tripId, location });
    }
  }, [socket]);

  return (
    <TransportSocketContext.Provider value={{ socket, isConnected, joinTrip, leaveTrip, emitLocationUpdate }}>
      {children}
    </TransportSocketContext.Provider>
  );
}

export function useTransportSocket() {
  const context = useContext(TransportSocketContext);
  if (context === undefined) {
    throw new Error('useTransportSocket must be used within a TransportSocketProvider');
  }
  return context;
}
