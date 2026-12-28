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
    placementStatus: 'pending',
    classId: null,
    students: { isDeleted: false },
  };
}
