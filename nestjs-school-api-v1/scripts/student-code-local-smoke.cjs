// Exercises the migration and concurrent allocation against the owner's local seed DB.
require('dotenv').config();
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { PrismaClient } = require('@prisma/client');

const target = new URL(process.env.DATABASE_URL);
if (!['localhost', '127.0.0.1', '::1'].includes(target.hostname) || target.pathname !== '/smart_school_system') {
  throw new Error('This smoke test only runs against the configured local development database.');
}
const prisma = new PrismaClient();
const userIds = [];
const studentIds = [];

async function main() {
  const schools = await prisma.schools.findMany({ select: { id: true }, take: 2 });
  assert.equal(schools.length, 2, 'Two local seed schools are required');
  const [school, other] = schools;
  const studentsMissingCodes = await prisma.students.count({ where: { studentCode: '' } });
  assert.equal(studentsMissingCodes, 0, 'Existing students need codes');
  const duplicates = await prisma.students.groupBy({ by: ['schoolId', 'studentCode'], _count: true, having: { studentCode: { _count: { gt: 1 } } } });
  assert.equal(duplicates.length, 0, 'Student codes must be unique within each school');

  for (let i = 0; i < 13; i++) {
    const id = randomUUID();
    userIds.push(id);
    await prisma.users.create({ data: { id, schoolId: school.id, fullName: 'Local student code test', passwordHash: 'disabled' } });
  }
  const results = await Promise.allSettled(userIds.slice(0, 12).map(userId => prisma.students.create({
    data: { schoolId: school.id, userId }, select: { id: true, studentCode: true },
  }).then(student => { studentIds.push(student.id); return student; })));
  const failed = results.find(result => result.status === 'rejected');
  if (failed) throw failed.reason;
  const created = results.map(result => result.value);
  assert.equal(new Set(created.map(student => student.studentCode)).size, created.length);
  assert.ok(created.every(student => /^ST-\d{6,}$/.test(student.studentCode)));
  const student = created[0];
  await assert.rejects(prisma.students.update({ where: { id: student.id }, data: { studentCode: 'ST-999999999' } }));
  await assert.rejects(prisma.students.update({ where: { id: student.id }, data: { schoolId: other.id } }));
  const after = await prisma.students.findUniqueOrThrow({ where: { id: student.id }, select: { studentCode: true, schoolId: true } });
  assert.equal(after.studentCode, student.studentCode);
  assert.equal(after.schoolId, school.id);
  await prisma.students.delete({ where: { id: student.id } });
  const replacement = await prisma.students.create({
    data: { schoolId: school.id, userId: userIds[12], studentCode: student.studentCode },
    select: { id: true, studentCode: true },
  });
  studentIds.push(replacement.id);
  assert.ok(!created.some(row => row.studentCode === replacement.studentCode), 'Codes must not be reused or supplied by callers');
  console.log('Student code backfill, concurrency, school isolation, immutability and non-reuse passed.');
}

main().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(async () => {
  if (studentIds.length) await prisma.students.deleteMany({ where: { id: { in: studentIds } } });
  if (userIds.length) await prisma.users.deleteMany({ where: { id: { in: userIds } } });
  await prisma.$disconnect();
});
