import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { TripEntity } from '../entities/trip.entity';
import { TripLogEntity } from '../entities/trip-log.entity';

@Injectable()
export class TripService {
  constructor(private readonly prisma: PrismaService) {}

  private unavailable(): never {
    throw new ServiceUnavailableException('Trip operations are not available');
  }

  async getActiveTrips(schoolId: string): Promise<TripEntity[]> {
    // TODO: Implement DB logic
    return this.unavailable();
  }

  async getTripById(tripId: string, schoolId: string): Promise<TripEntity> {
    // TODO: Implement DB logic
    return this.unavailable();
  }

  async startTrip(routeId: string, busId: string, schoolId: string): Promise<TripEntity> {
    // 1. Create Trip Record
    // 2. Snapshot Route Stops -> Trip Stops? (If we implement snapshots deep)
    return this.unavailable();
    // Mock return
  }

  async endTrip(tripId: string, schoolId: string): Promise<TripEntity> {
    return this.unavailable();
  }

  async logAction(tripId: string, data: any, schoolId: string): Promise<TripLogEntity> {
    return this.unavailable();
  }

  async updateLastLocation(tripId: string, location: { lat: number; lng: number }): Promise<void> {
    return this.unavailable();
  }

  async syncLogs(logs: any[], schoolId: string): Promise<{ synced: number }> {
    return this.unavailable();
  }
}
