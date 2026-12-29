import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../../../database/prisma/prisma.service';

type Trip = { id: string; schoolId: string; routeId: string; busId: string; driverId: string; startedAt: Date; endedAt: Date | null };
type Event = { id: string; tripId: string; studentId: string; action: string };

@Injectable()
export class DriverTripsService {
  private readonly logger = new Logger(DriverTripsService.name);
  constructor(private readonly prisma: PrismaService, @Optional() @Inject(CACHE_MANAGER) private readonly cache?: Cache) {}

  private context(schoolId: string, driverId: string) {
    if (!schoolId || !driverId) throw new ForbiddenException('School and driver context required');
  }

  async start(schoolId: string, driverId: string, routeId: string) {
    this.context(schoolId, driverId);
    return this.prisma.$transaction(async tx => {
      const route = await tx.busRoutes.findFirst({ where: { id: routeId, schoolId, isDeleted: false, isActive: true, buses: { schoolId, busDriverId: driverId, isDeleted: false, status: 'Active' } }, select: { id: true, busId: true } });
      if (!route?.busId) throw new NotFoundException('Route not found');
      const assignedBus = await tx.$queryRaw<Array<{ id: string }>>`SELECT "_id" AS id FROM "buses" WHERE "_id" = ${route.busId}::uuid AND "schoolId" = ${schoolId}::uuid AND "busDriverId" = ${driverId}::uuid AND "isDeleted" = false AND "status" = 'Active' FOR UPDATE`;
      if (!assignedBus.length) throw new NotFoundException('Route not found');
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`driver-bus:${schoolId}:${route.busId}`}, 0))`;
      const existing = await tx.$queryRaw<Trip[]>`SELECT * FROM "driver_trips" WHERE "schoolId" = ${schoolId}::uuid AND "busId" = ${route.busId}::uuid AND "endedAt" IS NULL`;
      if (existing.length) {
        if (existing[0].routeId === routeId && existing[0].driverId === driverId) return existing[0];
        throw new ConflictException('Bus already has an active trip');
      }
      const students = await tx.studentBusRoutes.findMany({ where: { schoolId, busRouteId: routeId, isDeleted: false, students: { schoolId, isDeleted: false, users: { schoolId } } }, select: { studentId: true } });
      const id = randomUUID();
      await tx.$executeRaw`INSERT INTO "driver_trips" ("id", "schoolId", "routeId", "busId", "driverId") VALUES (${id}::uuid, ${schoolId}::uuid, ${routeId}::uuid, ${route.busId}::uuid, ${driverId}::uuid)`;
      for (const student of students) if (student.studentId) await tx.$executeRaw`INSERT INTO "driver_trip_students" ("tripId", "schoolId", "studentId", "attendanceSessionId") VALUES (${id}::uuid, ${schoolId}::uuid, ${student.studentId}::uuid, ${randomUUID()}::uuid) ON CONFLICT DO NOTHING`;
      const created = await tx.$queryRaw<Trip[]>`SELECT * FROM "driver_trips" WHERE "id" = ${id}::uuid`;
      return created[0];
    });
  }

  async detail(schoolId: string, driverId: string, id: string) {
    this.context(schoolId, driverId);
    const trips = await this.prisma.$queryRaw<Trip[]>`SELECT t.* FROM "driver_trips" t JOIN "buses" b ON b."_id" = t."busId" AND b."schoolId" = t."schoolId" AND b."busDriverId" = t."driverId" AND b."isDeleted" = false WHERE t."id" = ${id}::uuid AND t."schoolId" = ${schoolId}::uuid AND t."driverId" = ${driverId}::uuid`;
    if (!trips.length) throw new NotFoundException('Trip not found');
    const students = await this.prisma.$queryRaw<Array<{ studentId: string; studentCode: string; fullName: string; nameAr: string | null; boarded: boolean; exited: boolean }>>`
      SELECT s."_id" AS "studentId", s."studentCode", u."fullName", u."nameAr",
        EXISTS (SELECT 1 FROM "driver_trip_events" e WHERE e."tripId" = ts."tripId" AND e."studentId" = ts."studentId" AND e."action" = 'BOARDED') AS boarded,
        EXISTS (SELECT 1 FROM "driver_trip_events" e WHERE e."tripId" = ts."tripId" AND e."studentId" = ts."studentId" AND e."action" = 'EXITED') AS exited
      FROM "driver_trip_students" ts JOIN "students" s ON s."_id" = ts."studentId" AND s."schoolId" = ts."schoolId"
      JOIN "users" u ON u."_id" = s."userId" AND u."schoolId" = ts."schoolId"
      WHERE ts."tripId" = ${id}::uuid AND ts."schoolId" = ${schoolId}::uuid ORDER BY u."fullName", s."_id"`;
    return { trip: trips[0], students };
  }

  async record(schoolId: string, driverId: string, id: string, studentId: string, action: string, requestId: string) {
    this.context(schoolId, driverId);
    if (!['BOARDED', 'EXITED'].includes(action)) throw new BadRequestException('Invalid trip action');
    const result = await this.prisma.$transaction(async tx => {
      const trips = await tx.$queryRaw<Trip[]>`SELECT t.* FROM "driver_trips" t JOIN "buses" b ON b."_id" = t."busId" AND b."schoolId" = t."schoolId" AND b."busDriverId" = t."driverId" AND b."isDeleted" = false WHERE t."id" = ${id}::uuid AND t."schoolId" = ${schoolId}::uuid AND t."driverId" = ${driverId}::uuid FOR UPDATE OF t, b`;
      if (!trips.length) throw new NotFoundException('Trip not found');
      const prior = await tx.$queryRaw<Event[]>`SELECT * FROM "driver_trip_events" WHERE "id" = ${requestId}::uuid`;
      if (prior.length) {
        if (prior[0].tripId !== id || prior[0].studentId !== studentId || prior[0].action !== action) throw new ConflictException('Request identifier already used');
        return { event: prior[0], busId: trips[0].busId };
      }
      if (trips[0].endedAt) throw new ConflictException('Trip already ended');
      const roster = await tx.$queryRaw<Array<{ studentId: string; attendanceSessionId: string }>>`SELECT "studentId", "attendanceSessionId" FROM "driver_trip_students" WHERE "tripId" = ${id}::uuid AND "schoolId" = ${schoolId}::uuid AND "studentId" = ${studentId}::uuid`;
      if (!roster.length) throw new NotFoundException('Student is not on this trip');
      await tx.$queryRaw`SELECT "_id" FROM "students" WHERE "_id" = ${studentId}::uuid AND "schoolId" = ${schoolId}::uuid FOR UPDATE`;
      const events = await tx.$queryRaw<Event[]>`SELECT * FROM "driver_trip_events" WHERE "tripId" = ${id}::uuid AND "studentId" = ${studentId}::uuid`;
      if (events.some(e => e.action === action) || (action === 'EXITED' && !events.some(e => e.action === 'BOARDED')) || (action === 'BOARDED' && events.some(e => e.action === 'EXITED'))) throw new ConflictException('Invalid student trip transition');
      if (action === 'BOARDED') {
        const open = await tx.$queryRaw<Array<{ id: string }>>`SELECT a."_id" AS id FROM "attendance" a WHERE a."schoolId" = ${schoolId}::uuid AND a."studentId" = ${studentId}::uuid AND a."locationType" = 'Bus' AND a."eventType" = 'CheckIn' AND a."isDeleted" = false AND NOT EXISTS (SELECT 1 FROM "attendance" x WHERE x."schoolId" = a."schoolId" AND x."sessionId" = a."sessionId" AND x."eventType" = 'CheckOut' AND x."isDeleted" = false) LIMIT 1`;
        if (open.length) throw new ConflictException('Student already has an open bus attendance session');
      }
      const existingExit = action === 'EXITED' ? await tx.attendance.findFirst({ where: { schoolId, studentId, sessionId: roster[0].attendanceSessionId, eventType: 'CheckOut', locationType: 'Bus', locationId: trips[0].busId, isDeleted: false }, select: { id: true } }) : null;
      const attendance = existingExit ?? await tx.attendance.create({ data: { schoolId, studentId, sessionId: roster[0].attendanceSessionId, eventType: action === 'BOARDED' ? 'CheckIn' : 'CheckOut', locationType: 'Bus', locationId: trips[0].busId, method: 'Manual', recordedBy: driverId } });
      const created = await tx.$queryRaw<Event[]>`INSERT INTO "driver_trip_events" ("id", "tripId", "studentId", "action", "attendanceId") VALUES (${requestId}::uuid, ${id}::uuid, ${studentId}::uuid, ${action}, ${attendance.id}::uuid) RETURNING *`;
      return { event: created[0], busId: trips[0].busId };
    });
    if (this.cache) {
      try {
        await Promise.all([this.cache.del(`bus:attendance:onbus:${result.busId}`), this.cache.del(`bus:attendance:stats:${result.busId}`)]);
      } catch {
        this.logger.warn('Could not invalidate bus attendance cache after recording trip event');
      }
    }
    return result.event;
  }

  async end(schoolId: string, driverId: string, id: string) {
    this.context(schoolId, driverId);
    return this.prisma.$transaction(async tx => {
      const trips = await tx.$queryRaw<Trip[]>`SELECT t.* FROM "driver_trips" t JOIN "buses" b ON b."_id" = t."busId" AND b."schoolId" = t."schoolId" AND b."busDriverId" = t."driverId" AND b."isDeleted" = false WHERE t."id" = ${id}::uuid AND t."schoolId" = ${schoolId}::uuid AND t."driverId" = ${driverId}::uuid FOR UPDATE OF t, b`;
      if (!trips.length) throw new NotFoundException('Trip not found');
      if (trips[0].endedAt) return trips[0];
      const onboard = await tx.$queryRaw<Array<{ count: bigint }>>`SELECT COUNT(*) AS count FROM "driver_trip_events" b WHERE b."tripId" = ${id}::uuid AND b."action" = 'BOARDED' AND NOT EXISTS (SELECT 1 FROM "driver_trip_events" x WHERE x."tripId" = b."tripId" AND x."studentId" = b."studentId" AND x."action" = 'EXITED')`;
      if (Number(onboard[0].count)) throw new ConflictException('Students are still on the bus');
      const updated = await tx.$queryRaw<Trip[]>`UPDATE "driver_trips" SET "endedAt" = CURRENT_TIMESTAMP WHERE "id" = ${id}::uuid RETURNING *`;
      return updated[0];
    });
  }
}
