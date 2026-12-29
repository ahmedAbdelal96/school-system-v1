require('dotenv').config();
require('ts-node/register/transpile-only');
require('tsconfig-paths/register');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { PrismaClient } = require('@prisma/client');
const { DriverTripsService } = require('../src/modules/operations/transport/services/driver-trips.service');
const { BusService } = require('../src/modules/operations/transport/services/bus.service');
const { TransportValidationService } = require('../src/modules/operations/transport/services/transport-validation.service');
const target = new URL(process.env.DATABASE_URL);
if (!['localhost', '127.0.0.1', '::1'].includes(target.hostname) || target.pathname !== '/smart_school_system') throw Error('Local development database required');
const prisma = new PrismaClient();
let driverId, studentUserId, studentId, busId, routeId, tripId;
async function main() {
  const school = await prisma.schools.findFirstOrThrow({ select: { id: true } });
  const schoolId = school.id;
  const studentUser = await prisma.users.create({ data: { schoolId, fullName: 'Trip smoke student', passwordHash: 'disabled' } }); studentUserId = studentUser.id;
  const student = await prisma.students.create({ data: { schoolId, userId: studentUserId }, select: { id: true, schoolId: true, studentCode: true } }); studentId = student.id;
  const driver = await prisma.users.create({ data: { schoolId, fullName: 'Trip smoke driver', passwordHash: 'disabled' } }); driverId = driver.id;
  const bus = await prisma.buses.create({ data: { schoolId, busNumber: `T${Date.now()}`, busDriverId: driverId } }); busId = bus.id;
  const route = await prisma.busRoutes.create({ data: { schoolId, busId, name: 'Trip smoke route' } }); routeId = route.id;
  await prisma.studentBusRoutes.create({ data: { schoolId, studentId: student.id, busRouteId: routeId } });
  const service = new DriverTripsService(prisma);
  const starts = await Promise.all([service.start(schoolId, driverId, routeId), service.start(schoolId, driverId, routeId)]);
  assert.equal(starts[0].id, starts[1].id); tripId = starts[0].id;
  const validation = new TransportValidationService(prisma, { findById: async () => bus }, {}, {}, {});
  await assert.rejects(validation.validateDriverExists(driverId, schoolId)); // User without the driver role
  await assert.rejects(validation.validateDriverExists(driverId, randomUUID())); // Another school
  let reassigned = false;
  const busService = new BusService(prisma, { log() {} }, { update: async () => { reassigned = true; } }, {}, validation, {});
  await assert.rejects(busService.removeDriver(busId, schoolId), error => error.status === 409);
  assert.equal(reassigned, false);
  const detail = await service.detail(schoolId, driverId, tripId);
  assert.equal(detail.students[0].studentCode, student.studentCode);
  await assert.rejects(service.detail(schoolId, randomUUID(), tripId));
  await assert.rejects(service.detail(randomUUID(), driverId, tripId));
  await assert.rejects(service.record(schoolId, randomUUID(), tripId, student.id, 'BOARDED', randomUUID()));
  await assert.rejects(service.record(schoolId, driverId, tripId, randomUUID(), 'BOARDED', randomUUID()));
  await assert.rejects(service.record(schoolId, driverId, tripId, student.id, 'EXITED', randomUUID()));
  const eventId = randomUUID();
  const [first, retry] = await Promise.all([
    service.record(schoolId, driverId, tripId, student.id, 'BOARDED', eventId),
    service.record(schoolId, driverId, tripId, student.id, 'BOARDED', eventId),
  ]);
  assert.equal(first.id, retry.id);
  await assert.rejects(service.record(schoolId, driverId, tripId, student.id, 'BOARDED', randomUUID()));
  await assert.rejects(service.end(schoolId, driverId, tripId));
  await service.record(schoolId, driverId, tripId, student.id, 'EXITED', randomUUID());
  await service.end(schoolId, driverId, tripId);
  const attendance = await prisma.attendance.findMany({ where: { schoolId, studentId: student.id, locationType: 'Bus', locationId: busId }, orderBy: { timestamp: 'asc' } });
  assert.deepEqual(attendance.map(row => row.eventType).sort(), ['CheckIn', 'CheckOut'].sort());
  assert.equal(attendance[0].sessionId, attendance[1].sessionId);
  await assert.rejects(service.record(schoolId, driverId, tripId, student.id, 'BOARDED', randomUUID()));
  assert.equal((await service.detail(schoolId, driverId, tripId)).students[0].studentCode, student.studentCode);
  console.log('Driver trip: concurrent start, school/driver access, idempotent boarding, end guard, exit and stable code passed.');
}
main().catch(e => { console.error(e.message); process.exitCode = 1; }).finally(async () => {
  if (tripId) { await prisma.$executeRaw`DELETE FROM "driver_trip_events" WHERE "tripId" = ${tripId}::uuid`; await prisma.$executeRaw`DELETE FROM "driver_trip_students" WHERE "tripId" = ${tripId}::uuid`; await prisma.$executeRaw`DELETE FROM "driver_trips" WHERE "id" = ${tripId}::uuid`; }
  if (studentId) await prisma.attendance.deleteMany({ where: { studentId } });
  if (routeId) { await prisma.studentBusRoutes.deleteMany({ where: { busRouteId: routeId } }); await prisma.busRoutes.deleteMany({ where: { id: routeId } }); }
  if (busId) await prisma.buses.deleteMany({ where: { id: busId } });
  if (studentId) await prisma.students.deleteMany({ where: { id: studentId } });
  if (studentUserId) await prisma.users.deleteMany({ where: { id: studentUserId } });
  if (driverId) await prisma.users.deleteMany({ where: { id: driverId } });
  await prisma.$disconnect();
});
