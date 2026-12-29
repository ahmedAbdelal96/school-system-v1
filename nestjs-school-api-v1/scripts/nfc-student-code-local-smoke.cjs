require('dotenv').config();
require('ts-node/register/transpile-only');
require('tsconfig-paths/register');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { PrismaClient } = require('@prisma/client');
const { NfcService } = require('../src/modules/operations/nfc/nfc.service');

const target = new URL(process.env.DATABASE_URL);
if (!['localhost', '127.0.0.1', '::1'].includes(target.hostname) || target.pathname !== '/smart_school_system') {
  throw new Error('This test only runs against the local development database.');
}
const prisma = new PrismaClient();
const userId = randomUUID();
let studentId;
let schoolId;
const tagUids = [`local-test-${randomUUID()}`, `local-test-${randomUUID()}`, `local-test-${randomUUID()}`];

async function main() {
  const school = await prisma.schools.findFirstOrThrow({ select: { id: true } });
  schoolId = school.id;
  await prisma.users.create({ data: { id: userId, schoolId, fullName: 'Local NFC test', passwordHash: 'disabled' } });
  const student = await prisma.students.create({ data: { schoolId, userId }, select: { id: true, studentCode: true } });
  studentId = student.id;
  const service = new NfcService(prisma, {});
  const tag = await service.createTag(schoolId, undefined, { tagUid: tagUids[0] });
  await service.assignTag(schoolId, tag.id, { studentId });
  await service.markBroken(schoolId, tag.id);
  const results = await Promise.allSettled([
    service.replaceTag(schoolId, tag.id, { newTagUid: tagUids[1] }),
    service.replaceTag(schoolId, tag.id, { newTagUid: tagUids[2] }),
  ]);
  assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
  const after = await prisma.students.findUniqueOrThrow({ where: { id: studentId }, select: { studentCode: true } });
  assert.equal(after.studentCode, student.studentCode);
  const tags = await prisma.nfcTags.findMany({ where: { schoolId, studentId }, select: { tagUid: true, status: true, replacedByTagId: true } });
  assert.equal(tags.filter(row => row.status === 'ACTIVE').length, 1);
  assert.ok(tags.find(row => row.tagUid === tagUids[0] && row.status === 'REPLACED' && row.replacedByTagId));
  const events = await prisma.studentCardLifecycleEvents.count({ where: { schoolId, studentId, eventType: 'BROKEN' } });
  assert.equal(events, 1);
  console.log('Local database: broken-card replacement, concurrent retry, lifecycle history and stable student code passed.');
}

main().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(async () => {
  const tags = await prisma.nfcTags.findMany({ where: { tagUid: { in: tagUids } }, select: { id: true } });
  if (tags.length) await prisma.studentCardLifecycleEvents.deleteMany({ where: { tagId: { in: tags.map(tag => tag.id) } } });
  await prisma.nfcTags.deleteMany({ where: { tagUid: { in: tagUids } } });
  if (studentId) await prisma.students.deleteMany({ where: { id: studentId } });
  await prisma.users.deleteMany({ where: { id: userId } });
  await prisma.$disconnect();
});
