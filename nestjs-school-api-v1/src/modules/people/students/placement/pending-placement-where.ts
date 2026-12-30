import { Prisma } from '@prisma/client';

/** Shared definition for the placement queue and its school-wide summaries. */
export function pendingPlacementWhere(
  schoolId: string,
  academicYearId: string,
  gradeLevelId?: string,
): Prisma.StudentAcademicYearsWhereInput {
  return {
    schoolId,
    academicYearId,
    ...(gradeLevelId ? { gradeLevelId } : {}),
    // 'second_round' enrollments (دور ثانٍ pending from year close) sit
    // in the same placement queue once their result is known.
    placementStatus: { in: ['pending', 'second_round'] },
    classId: null,
    students: { isDeleted: false },
  };
}
