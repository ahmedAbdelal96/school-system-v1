/* Restores missing current-year enrollment from the seed's current student/class projection.
 * Dry run by default. Only intended for this project's localhost development database.
 */
require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const db = new PrismaClient();

async function main() {
  const target = new URL(process.env.DATABASE_URL || '');
  if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(target.hostname) || target.pathname !== '/smart_school_system') {
    throw new Error('This repair only runs against the existing local smart_school_system database');
  }
  const apply = process.argv.includes('--apply');
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const schools = await db.schools.findMany({ where: { isDeleted: false }, select: { id: true, name: true } });
  for (const school of schools) {
    const years = await db.academicYears.findMany({ where: { schoolId: school.id, status: 'active', deletedAt: null, startDate: { lte: today }, endDate: { gte: today } }, select: { id: true } });
    if (years.length !== 1) {
      console.log(JSON.stringify({ school: school.name, skipped: 'expected exactly one current academic year', currentYears: years.length }));
      continue;
    }
    const yearId = years[0].id;
    const students = await db.students.findMany({
      where: { schoolId: school.id, isDeleted: false, classId: { not: null }, gradeLevelId: { not: null }, studentAcademicYears: { none: { academicYearId: yearId } } },
      select: { id: true, classId: true, gradeLevelId: true, status: true, classes: { select: { schoolId: true, gradeLevelId: true, isDeleted: true } }, gradeLevels: { select: { schoolId: true, isDeleted: true } } },
    });
    const valid = students.filter(s => s.classes && !s.classes.isDeleted && s.classes.schoolId === school.id && s.classes.gradeLevelId === s.gradeLevelId && s.gradeLevels && !s.gradeLevels.isDeleted && s.gradeLevels.schoolId === school.id);
    let inserted = 0;
    if (apply && valid.length) {
      inserted = await db.$transaction(async tx => {
        const created = await tx.studentAcademicYears.createManyAndReturn({
          data: valid.map(s => ({ schoolId: school.id, studentId: s.id, academicYearId: yearId, gradeLevelId: s.gradeLevelId, classId: s.classId, status: s.status, placementStatus: 'assigned' })),
          skipDuplicates: true,
          select: { studentId: true, gradeLevelId: true, classId: true },
        });
        await tx.studentPlacementHistory.createMany({ data: created.map(s => ({ studentId: s.studentId, schoolId: school.id, academicYearId: yearId, gradeLevelId: s.gradeLevelId, newClassId: s.classId, action: 'assign', reason: 'Local seed placement recovery', effectiveDate: today })) });
        return created.length;
      }, { timeout: 30000 });
    }
    console.log(JSON.stringify({ school: school.name, missing: students.length, valid: valid.length, invalid: students.length - valid.length, inserted, mode: apply ? 'apply' : 'dry-run' }));
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => db.$disconnect());
