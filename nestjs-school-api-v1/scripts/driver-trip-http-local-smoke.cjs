require('dotenv').config();
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const bcrypt = require('bcrypt');
const { PrismaClient } = require('@prisma/client');
const { chromium } = require('../../school-dashboard/node_modules/playwright');

const target = new URL(process.env.DATABASE_URL);
if (!['localhost', '127.0.0.1', '::1'].includes(target.hostname) || target.pathname !== '/smart_school_system') throw Error('Local development database required');
const prisma = new PrismaClient();
let driverId, otherDriverId, studentUserId, studentId, busId, routeId, tripId, roleId, createdRole = false;
async function main() {
  const school = await prisma.schools.findFirstOrThrow({ select: { id: true } });
  const schoolId = school.id;
  let role = await prisma.roles.findFirst({ where: { name: 'BusDriver' } });
  if (!role) { role = await prisma.roles.create({ data: { name: 'BusDriver' } }); createdRole = true; }
  roleId = role.id;
  const email = `trip-${randomUUID()}@local.test`;
  const password = randomUUID() + 'Aa1!';
  const driver = await prisma.users.create({ data: { schoolId, roleId, fullName: 'Trip smoke driver', email, emailVerified: true, passwordHash: await bcrypt.hash(password, 10) } }); driverId = driver.id;
  const otherEmail = `trip-other-${randomUUID()}@local.test`;
  const other = await prisma.users.create({ data: { schoolId, roleId, fullName: 'Other smoke driver', email: otherEmail, emailVerified: true, passwordHash: await bcrypt.hash(password, 10) } }); otherDriverId = other.id;
  const studentUser = await prisma.users.create({ data: { schoolId, fullName: 'Trip Student', nameAr: 'طالب الرحلة', passwordHash: 'disabled' } }); studentUserId = studentUser.id;
  const student = await prisma.students.create({ data: { schoolId, userId: studentUserId } }); studentId = student.id;
  const bus = await prisma.buses.create({ data: { schoolId, busNumber: `T${Date.now()}`, busDriverId: driverId } }); busId = bus.id;
  const route = await prisma.busRoutes.create({ data: { schoolId, busId, name: 'Trip smoke route' } }); routeId = route.id;
  await prisma.studentBusRoutes.create({ data: { schoolId, studentId, busRouteId: routeId } });
  const base = 'http://localhost:8000/api/v1';
  const login = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
  const loginBody = await login.json();
  const token = (loginBody.data || loginBody).accessToken;
  assert.ok(login.ok && token, `Driver login failed: ${login.status}`);
  const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
  const started = await fetch(`${base}/transport/driver/trips`, { method: 'POST', headers, body: JSON.stringify({ routeId }) });
  assert.ok(started.ok, `Start failed: ${started.status}`);
  const startBody = await started.json(); tripId = (startBody.data || startBody).id;
  const otherLogin = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: otherEmail, password }) });
  const otherBody = await otherLogin.json();
  const otherToken = (otherBody.data || otherBody).accessToken;
  assert.ok(otherLogin.ok && otherToken, `Other driver login failed: ${otherLogin.status}`);
  const denied = await fetch(`${base}/transport/driver/trips/${tripId}`, { headers: { authorization: `Bearer ${otherToken}` } });
  assert.equal(denied.status, 404, 'Another driver must not read the trip');
  const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  try {
    const context = await browser.newContext();
    await context.addCookies([{ name: 'school_access_token', value: token, url: 'http://localhost:3000' }]);
    const page = await context.newPage();
    for (const locale of ['ar', 'en']) {
      const response = await page.goto(`http://localhost:3000/${locale}/driver/trip/${tripId}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
      assert.equal(response.status(), 200);
      await page.getByText(student.studentCode, { exact: true }).waitFor({ timeout: 45000 });
      await page.getByText(locale === 'ar' ? 'طالب الرحلة' : 'Trip Student', { exact: true }).waitFor();
      console.log(`${locale} authenticated trip: name and student code visible`);
    }
    await page.getByRole('button', { name: 'Record boarding' }).click();
    await page.getByText('On board', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Record exit' }).click();
    await page.getByText('Exited the bus', { exact: true }).waitFor();
    const attendance = await prisma.attendance.findMany({ where: { schoolId, studentId, locationType: 'Bus', locationId: busId } });
    assert.deepEqual(attendance.map(row => row.eventType).sort(), ['CheckIn', 'CheckOut'].sort());
    assert.equal(attendance[0].sessionId, attendance[1].sessionId);
    console.log('Authenticated browser boarding and exit persisted as paired attendance records.');
  } finally { await browser.close(); }
}
main().catch(e => { console.error(e.message); process.exitCode = 1; }).finally(async () => {
  if (tripId) { await prisma.$executeRaw`DELETE FROM "driver_trip_events" WHERE "tripId" = ${tripId}::uuid`; await prisma.$executeRaw`DELETE FROM "driver_trip_students" WHERE "tripId" = ${tripId}::uuid`; await prisma.$executeRaw`DELETE FROM "driver_trips" WHERE "id" = ${tripId}::uuid`; }
  if (studentId) await prisma.attendance.deleteMany({ where: { studentId } });
  if (routeId) { await prisma.studentBusRoutes.deleteMany({ where: { busRouteId: routeId } }); await prisma.busRoutes.deleteMany({ where: { id: routeId } }); }
  if (busId) await prisma.buses.deleteMany({ where: { id: busId } });
  if (studentId) await prisma.students.deleteMany({ where: { id: studentId } });
  if (studentUserId) await prisma.users.deleteMany({ where: { id: studentUserId } });
  for (const userId of [driverId, otherDriverId].filter(Boolean)) { await prisma.refreshTokens.deleteMany({ where: { userId } }); await prisma.auditLogs.deleteMany({ where: { userId } }); await prisma.users.deleteMany({ where: { id: userId } }); }
  if (createdRole && roleId && !(await prisma.users.count({ where: { roleId } }))) await prisma.roles.deleteMany({ where: { id: roleId } });
  await prisma.$disconnect();
});
