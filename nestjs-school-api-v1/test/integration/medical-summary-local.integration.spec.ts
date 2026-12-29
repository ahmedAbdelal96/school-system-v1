import { config } from 'dotenv';
import { randomUUID } from 'crypto';
import { NotFoundException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { MedicalRecordsService } from '../../src/modules/operations/medicalRecords/medical-records.service';

config({ path: '.env', override: true });
const run = process.env.RUN_LOCAL_MEDICAL_TEST === 'true' ? describe : describe.skip;

run('Medical summary using the local development database', () => {
  const db = new PrismaClient();
  const logger = { log() {}, error() {} };
  const service = new MedicalRecordsService(db as any, logger as any);
  const marker = `medical-summary-test-${randomUUID()}`;
  let schoolId: string;
  let studentId: string;
  let recordIds: string[] = [];

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL || '');
    if (url.hostname !== 'localhost' || url.pathname !== '/smart_school_system') throw new Error('Expected local development database');
    const student = await db.students.findFirstOrThrow({ where: { isDeleted: false }, select: { id: true, schoolId: true } });
    schoolId = student.schoolId!;
    studentId = student.id;
    for (let i = 0; i < 3; i++) {
      const record = await db.medicalRecords.create({ data: { schoolId, studentId, diagnosis: marker, treatment: 'daily treatment', date: new Date('2020-01-01') } });
      recordIds.push(record.id);
    }
  });

  afterAll(async () => {
    if (recordIds.length) await db.medicalRecords.deleteMany({ where: { id: { in: recordIds }, schoolId, diagnosis: marker } });
    await db.$disconnect();
  });

  it('returns only actual history counts and leaves unconfirmed medical facts unavailable', async () => {
    const result = await service.getStudentMedicalSummary(studentId, schoolId);
    expect(result.totalRecords).toBeGreaterThanOrEqual(3);
    expect(result.chronicConditions).toBeNull();
    expect(result.currentMedications).toBeNull();
    expect(result.emergencyInfo).toBeNull();
    expect((await service.getMedicalStats(schoolId)).emergencyCases).toBeNull();
    const first = await service.getStudentMedicalRecords(studentId, schoolId, { page: 1, limit: 1 });
    const second = await service.getStudentMedicalRecords(studentId, schoolId, { page: 2, limit: 1 });
    expect(first.data).toHaveLength(1);
    expect(second.data).toHaveLength(1);
    expect(first.totalItems).toBe(result.totalRecords);
    expect(first.data[0].id).not.toBe(second.data[0].id);
    const other = await db.schools.findFirstOrThrow({ where: { id: { not: schoolId } }, select: { id: true } });
    await expect(service.getStudentMedicalSummary(studentId, other.id)).rejects.toBeInstanceOf(NotFoundException);
  });
});
