import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { TripEntity } from '../entities/trip.entity';
import { TripLogEntity } from '../entities/trip-log.entity';

@Injectable()
export class TripService {
  private readonly logger = new Logger(TripService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getActiveTrips(schoolId: string): Promise<TripEntity[]> {
    // TODO: Implement DB logic
    return [];
  }

  async getTripById(tripId: string, schoolId: string): Promise<TripEntity> {
    // TODO: Implement DB logic
    throw new NotFoundException(`Trip with ID ${tripId} not found`);
  }

  async startTrip(routeId: string, busId: string, schoolId: string): Promise<TripEntity> {
    // 1. Create Trip Record
    // 2. Snapshot Route Stops -> Trip Stops? (If we implement snapshots deep)
    this.logger.log(`Starting trip for route ${routeId} with bus ${busId}`);
    // Mock return
    return {
      id: 'mock-trip-id',
      status: 'IN_PROGRESS',
      routeId,
      busId,
      schoolId,
      driverId: 'mock-driver-id',
      date: new Date().toISOString().split('T')[0],
      createdAt: new Date(),
      updatedAt: new Date(),
    } as TripEntity;
  }

  async endTrip(tripId: string, schoolId: string): Promise<TripEntity> {
    this.logger.log(`Ending trip ${tripId}`);
    return {
      id: tripId,
      status: 'COMPLETED',
      schoolId,
      routeId: 'mock',
      busId: 'mock',
      driverId: 'mock',
      date: new Date().toISOString(),
      createdAt: new Date(),
      updatedAt: new Date(),
    } as TripEntity;
  }

  async logAction(tripId: string, data: any, schoolId: string): Promise<TripLogEntity> {
    this.logger.log(`Logging action for trip ${tripId}: ${JSON.stringify(data)}`);
    return {
      id: 'mock-log-id',
      tripId,
      studentId: data.studentId,
      stopId: data.stopId,
      action: data.action,
      timestamp: new Date(),
      synced: true,
      createdAt: new Date(),
    } as TripLogEntity;
  }

  async updateLastLocation(tripId: string, location: { lat: number; lng: number }): Promise<void> {
    // Update Redis or DB with latest location for quick access
    // this.logger.debug(`Location update for ${tripId}: ${location.lat}, ${location.lng}`);
  }

  async syncLogs(logs: any[], schoolId: string): Promise<{ synced: number }> {
    this.logger.log(`Syncing ${logs.length} logs for school ${schoolId}`);
    // Loop and save
    return { synced: logs.length };
  }
}
