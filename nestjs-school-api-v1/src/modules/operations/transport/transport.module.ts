import { Module } from '@nestjs/common';
import { CacheModule } from '@nestjs/cache-manager';

import { TransportController } from './transport.controller';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LoggerModule } from '../../../logger/logger.module';
import { NotificationsModule } from '../../engagement/notifications/notifications.module';
import { CountersModule } from '../../platform/counters/counters.module';

// Repositories
import {
  BusRepository,
  RouteRepository,
  StudentBusRepository,
  SupervisorRepository,
} from './repositories';

import { TripService } from './services/trip.service';
import { DriverRoutesService } from './services/driver-routes.service';
import { DriverTripsService } from './services/driver-trips.service';
import { TransportGateway } from './transport.gateway';
import { AuthModule } from '../../platform/auth/auth.module';
import { UsersModule } from '../../platform/users/users.module';
import { AttendanceModule } from '../../academics/attendance/attendance.module';

// Services
import {
  TransportValidationService,
  BusService,
  RouteService,
  TransportQueryService,
  BusAttendanceService,
} from './services';

const repositories = [BusRepository, RouteRepository, StudentBusRepository, SupervisorRepository];

const services = [
  TransportValidationService,
  BusService,
  RouteService,
  TransportQueryService,
  BusAttendanceService,
  TripService, // Added
  DriverRoutesService,
  DriverTripsService,
];

@Module({
  imports: [
    PrismaModule,
    LoggerModule,
    NotificationsModule,
    CountersModule,
    CacheModule.register({ ttl: 60 }),
    AuthModule, // Added for WsJwtGuard
    UsersModule, // Provides UserQueryService used by websocket authentication
    AttendanceModule,
  ],
  providers: [...repositories, ...services, TransportGateway], // Added Gateway
  controllers: [TransportController],
  exports: [BusService, RouteService, TransportQueryService, BusAttendanceService, TripService],
})
export class TransportModule {}
