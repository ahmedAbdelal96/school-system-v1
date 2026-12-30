import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * Shared transaction lock boundary for every Attendance writer.
 *
 * A student row is the smallest durable coordination point shared by the
 * manual, bulk, NFC, and transport attendance paths. Lock IDs are sorted and
 * de-duplicated so overlapping bulk requests cannot deadlock by acquiring
 * students in request order.
 */
@Injectable()
export class AttendanceConcurrencyService {
  async lockStudentsForUpdate(
    tx: Prisma.TransactionClient,
    studentIds: string[],
    schoolId: string,
  ): Promise<void> {
    const orderedStudentIds = [...new Set(studentIds)].sort();
    if (orderedStudentIds.length === 0) return;

    await tx.$queryRaw(
      Prisma.sql`
        SELECT "_id"
        FROM "students"
        WHERE "_id" IN (${Prisma.join(orderedStudentIds.map((id) => Prisma.sql`${id}::uuid`))})
          AND "schoolId" = ${schoolId}::uuid
        ORDER BY "_id"
        FOR UPDATE
      `,
    );
  }
}
