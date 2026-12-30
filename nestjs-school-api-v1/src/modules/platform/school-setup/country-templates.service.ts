import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import {
  COUNTRY_TEMPLATES,
  countryTemplate,
  splitYearIntoTerms,
  stageTypeForNameAr,
  termWordAr,
} from './country-templates';
import { ApplyCountryTemplateDto } from './dto/country-template.dto';

/**
 * Country templates (قوالب بلد مصر/سعودية/خليج): editable starter data
 * that turns new-school setup from blank forms into one review screen.
 *
 * Applying a template is one transaction and idempotent-ish: rows are
 * matched by Arabic name inside the school and reused, never updated
 * or duplicated, so re-applying (or applying onto a school that
 * already has some structure) only creates what is missing and never
 * touches existing data. Created vs reused counts are both returned.
 */

export interface TemplateActor {
  userId: string;
  roles: string[];
}

const ADMIN_ROLES = ['superadmin', 'itsupport', 'admin', 'manager'];
const SECTION_LETTERS_AR = ['أ', 'ب', 'ج', 'د', 'هـ', 'و', 'ز', 'ح', 'ط', 'ي'];

@Injectable()
export class CountryTemplatesService {
  constructor(private readonly prisma: PrismaService) {}

  requireSchool(schoolId?: string | null): string {
    if (!schoolId) {
      throw new BadRequestException('لم يتم تحديد المدرسة في سياق الطلب');
    }
    return schoolId;
  }

  list(actor: TemplateActor) {
    this.requireAdmin(actor);
    return COUNTRY_TEMPLATES;
  }

  async apply(schoolId: string, actor: TemplateActor, dto: ApplyCountryTemplateDto) {
    this.requireAdmin(actor);
    const template = countryTemplate(dto.templateCode);
    if (!template) {
      throw new BadRequestException('قالب البلد غير معروف — اختر مصر أو السعودية أو الخليج');
    }
    const yearStart = parseDate(dto.year.startDate);
    const yearEnd = parseDate(dto.year.endDate);
    if (yearStart > yearEnd) {
      throw new BadRequestException('تاريخ بداية السنة يجب أن يكون قبل تاريخ نهايتها');
    }
    const stageInputs = dto.stages
      .map((stage) => ({
        nameAr: stage.nameAr.trim(),
        grades: stage.grades
          .map((grade) => ({ nameAr: grade.nameAr.trim(), sections: grade.sections }))
          .filter((grade) => grade.nameAr),
      }))
      .filter((stage) => stage.nameAr && stage.grades.length > 0);
    if (stageInputs.length === 0) {
      throw new BadRequestException('اختر مرحلة واحدة على الأقل بصفوفها قبل تطبيق القالب');
    }
    const gradeNames = stageInputs.flatMap((stage) => stage.grades.map((g) => g.nameAr));
    if (new Set(gradeNames).size !== gradeNames.length) {
      throw new BadRequestException('يوجد صف مكرر بنفس الاسم في القالب — احذف التكرار ثم طبّق');
    }
    const subjectNames = [
      ...new Set((dto.subjects ?? template.subjects).map((s) => s.trim()).filter(Boolean)),
    ];
    if (subjectNames.length === 0) {
      throw new BadRequestException('اختر مادة واحدة على الأقل أو اترك مواد القالب كما هي');
    }

    return this.prisma.$transaction(
      async (tx: any) => {
        await tx.$queryRaw`SELECT "_id" FROM "schools" WHERE "_id" = ${schoolId}::uuid FOR UPDATE`;
        const school = await tx.schools.findFirst({
          where: { id: schoolId, isDeleted: false },
          select: { id: true, currency: true },
        });
        if (!school) throw new NotFoundException('المدرسة غير موجودة');

        const created = {
          terms: 0,
          gradeLevels: 0,
          classes: 0,
          subjects: 0,
          curriculum: 0,
          policies: 0,
          feeStructures: 0,
          dayStructures: 0,
        };
        const reused = { ...created };

        // ---- Year + terms -------------------------------------------
        let year = await tx.academicYears.findFirst({
          where: { schoolId, deletedAt: null, name: dto.year.name.trim() },
        });
        if (!year) {
          const otherActive = await tx.academicYears.findFirst({
            where: { schoolId, deletedAt: null, status: 'active' },
            select: { id: true },
          });
          year = await tx.academicYears.create({
            data: {
              schoolId,
              name: dto.year.name.trim(),
              nameAr: dto.year.nameAr.trim(),
              startDate: yearStart,
              endDate: yearEnd,
              status: otherActive ? 'draft' : 'active',
            },
          });
        }
        const existingTerms = await tx.academicTerms.findMany({
          where: { schoolId, academicYearId: year.id, isDeleted: false },
          orderBy: { startDate: 'asc' },
        });
        let terms = existingTerms;
        if (existingTerms.length === 0) {
          const split = splitYearIntoTerms(
            new Date(year.startDate),
            new Date(year.endDate),
            template.termsPerYear,
            termWordAr(template.code),
          );
          await tx.academicTerms.createMany({
            // One active term per year is enforced by the database:
            // the first term starts active, the rest stay draft until
            // the school activates them in turn.
            data: split.map((term, index) => ({
              schoolId,
              academicYearId: year.id,
              name: term.name,
              nameAr: term.nameAr,
              startDate: term.startDate,
              endDate: term.endDate,
              status: year.status === 'active' && index === 0 ? 'active' : 'draft',
            })),
          });
          created.terms = split.length;
          terms = await tx.academicTerms.findMany({
            where: { schoolId, academicYearId: year.id, isDeleted: false },
            orderBy: { startDate: 'asc' },
          });
        } else {
          reused.terms = existingTerms.length;
        }

        // ---- Grade levels + classes ---------------------------------
        const existingGrades = await tx.gradeLevels.findMany({
          where: { schoolId, isDeleted: false },
        });
        const gradeByNameAr = new Map<string, any>(
          existingGrades.map((grade: any) => [(grade.nameAr?.trim() || grade.name).trim(), grade]),
        );
        const usedCodes = new Set(existingGrades.map((grade: any) => grade.code));
        let nextOrder =
          existingGrades.reduce(
            (max: number, grade: any) => Math.max(max, grade.displayOrder ?? 0),
            0,
          ) + 1;
        const gradeRows: any[] = [];
        for (const stage of stageInputs) {
          for (const gradeInput of stage.grades) {
            let grade = gradeByNameAr.get(gradeInput.nameAr);
            if (!grade) {
              let code = `GL-${nextOrder}`;
              while (usedCodes.has(code)) code = `${code}-x`;
              usedCodes.add(code);
              grade = await tx.gradeLevels.create({
                data: {
                  schoolId,
                  name: gradeInput.nameAr,
                  nameAr: gradeInput.nameAr,
                  code,
                  stage: stageTypeForNameAr(stage.nameAr),
                  displayOrder: nextOrder,
                },
              });
              gradeByNameAr.set(gradeInput.nameAr, grade);
              created.gradeLevels += 1;
            } else {
              reused.gradeLevels += 1;
            }
            nextOrder = Math.max(nextOrder + 1, (grade.displayOrder ?? 0) + 1);
            gradeRows.push({ grade, sections: gradeInput.sections });
          }
        }

        const existingClasses = await tx.classes.findMany({
          where: { schoolId, isDeleted: false },
          select: { id: true, name: true, nameAr: true, gradeLevelId: true },
        });
        const classKey = (gradeLevelId: string, nameAr: string) => `${gradeLevelId}|${nameAr}`;
        const existingClassKeys = new Set(
          existingClasses.map((klass: any) =>
            classKey(klass.gradeLevelId, (klass.nameAr?.trim() || klass.name).trim()),
          ),
        );
        const classesToCreate: any[] = [];
        for (const { grade, sections } of gradeRows) {
          for (let section = 0; section < sections; section++) {
            const letter = SECTION_LETTERS_AR[section] ?? `${section + 1}`;
            const nameAr = `${grade.nameAr?.trim() || grade.name} / ${letter}`;
            if (existingClassKeys.has(classKey(grade.id, nameAr))) {
              reused.classes += 1;
              continue;
            }
            classesToCreate.push({
              schoolId,
              name: nameAr,
              nameAr,
              gradeLevelId: grade.id,
              maxStudents: 35,
            });
            existingClassKeys.add(classKey(grade.id, nameAr));
          }
        }
        if (classesToCreate.length) {
          const result = await tx.classes.createMany({ data: classesToCreate });
          created.classes = result.count;
        }

        // ---- Subjects + default curriculum --------------------------
        const existingSubjects = await tx.subjects.findMany({
          where: { schoolId, isDeleted: false },
        });
        const subjectByNameAr = new Map<string, any>(
          existingSubjects.map((subject: any) => [
            (subject.nameAr?.trim() || subject.name).trim(),
            subject,
          ]),
        );
        const usedSubjectCodes = new Set(existingSubjects.map((s: any) => s.code));
        const subjectRows: any[] = [];
        for (const [index, nameAr] of subjectNames.entries()) {
          let subject = subjectByNameAr.get(nameAr);
          if (!subject) {
            let code = `SUB-${index + 1}`;
            while (usedSubjectCodes.has(code)) code = `${code}-x`;
            usedSubjectCodes.add(code);
            subject = await tx.subjects.create({
              data: { schoolId, name: nameAr, nameAr, code },
            });
            subjectByNameAr.set(nameAr, subject);
            created.subjects += 1;
          } else {
            reused.subjects += 1;
          }
          subjectRows.push(subject);
        }

        const existingCurriculum = await tx.gradeLevelCurriculum.findMany({
          where: { schoolId, academicYearId: year.id },
          select: { gradeLevelId: true, subjectId: true },
        });
        const curriculumKeys = new Set(
          existingCurriculum.map((row: any) => `${row.gradeLevelId}|${row.subjectId}`),
        );
        const curriculumToCreate: any[] = [];
        for (const { grade } of gradeRows) {
          subjectRows.forEach((subject, index) => {
            const key = `${grade.id}|${subject.id}`;
            if (curriculumKeys.has(key)) {
              reused.curriculum += 1;
              return;
            }
            curriculumToCreate.push({
              schoolId,
              gradeLevelId: grade.id,
              academicYearId: year.id,
              subjectId: subject.id,
              weeklyPeriods: 2,
              countsInTotal: true,
              displayOrder: index,
            });
            curriculumKeys.add(key);
          });
        }
        if (curriculumToCreate.length) {
          const result = await tx.gradeLevelCurriculum.createMany({
            data: curriculumToCreate,
            skipDuplicates: true,
          });
          created.curriculum = result.count;
        }

        // ---- Day structure ------------------------------------------
        if (dto.applyDayStructure !== false) {
          const existingStructure = await tx.timetableDayStructures.findFirst({
            where: { schoolId, name: 'هيكل اليوم الافتراضي' },
          });
          if (existingStructure) {
            reused.dayStructures += 1;
          } else {
            const anyDefault = await tx.timetableDayStructures.findFirst({
              where: { schoolId, isDefault: true },
              select: { id: true },
            });
            const structure = await tx.timetableDayStructures.create({
              data: {
                schoolId,
                name: 'هيكل اليوم الافتراضي',
                workingDays: template.dayStructure.workdays,
                isDefault: !anyDefault,
              },
            });
            const periods: any[] = [];
            let cursor = minutesOf(template.dayStructure.dayStartTime);
            let order = 1;
            for (let period = 1; period <= template.dayStructure.periods; period++) {
              const start = cursor;
              const end = start + template.dayStructure.periodMinutes;
              periods.push({
                schoolId,
                dayStructureId: structure.id,
                order: order++,
                label: `الحصة ${period}`,
                startTime: timeOf(start),
                endTime: timeOf(end),
                isBreak: false,
              });
              cursor = end;
              if (
                period === template.dayStructure.breakAfter &&
                period < template.dayStructure.periods
              ) {
                const breakEnd = cursor + template.dayStructure.breakMinutes;
                periods.push({
                  schoolId,
                  dayStructureId: structure.id,
                  order: order++,
                  label: 'فسحة',
                  startTime: timeOf(cursor),
                  endTime: timeOf(breakEnd),
                  isBreak: true,
                });
                cursor = breakEnd;
              }
            }
            await tx.timetableDayPeriods.createMany({ data: periods });
            created.dayStructures += 1;
          }
          // School settings are only created when absent — existing
          // settings are never overwritten by a template.
          const settings = await tx.schoolSettings.findUnique({ where: { schoolId } });
          if (!settings) {
            await tx.schoolSettings.create({
              data: {
                schoolId,
                currency: school.currency,
                workingDays: template.dayStructure.workdays,
                schoolDayStartTime: template.dayStructure.dayStartTime,
                periodDurationMinutes: template.dayStructure.periodMinutes,
                periodCount: template.dayStructure.periods,
              },
            });
          }
        }

        // ---- Assessment policies ------------------------------------
        if (dto.applyAssessment !== false) {
          for (const { grade } of gradeRows) {
            for (const term of terms) {
              const existingPolicy = await tx.assessmentPolicies.findFirst({
                where: {
                  schoolId,
                  academicYearId: year.id,
                  termId: term.id,
                  gradeLevelId: grade.id,
                  status: 'active',
                },
                select: { id: true },
              });
              if (existingPolicy) {
                reused.policies += 1;
                continue;
              }
              const policy = await tx.assessmentPolicies.create({
                data: {
                  schoolId,
                  name: `سياسة تقييم ${grade.nameAr?.trim() || grade.name}`,
                  academicYearId: year.id,
                  termId: term.id,
                  gradeLevelId: grade.id,
                  status: 'active',
                  passPercent: template.assessment.passMark,
                  secondRoundMaxFailed: template.assessment.secondRoundMaxFailed,
                  createdBy: actor.userId || null,
                },
              });
              await tx.assessmentComponents.createMany({
                data: template.assessment.components.map((component, index) => ({
                  schoolId,
                  policyId: policy.id,
                  name: component.name,
                  nameAr: component.nameAr,
                  maxScore: component.maxScore,
                  weight: component.weight,
                  displayOrder: index,
                  sourceType: component.sourceType,
                })),
              });
              await tx.assessmentBands.createMany({
                data: template.assessment.bands.map((band, index) => ({
                  schoolId,
                  policyId: policy.id,
                  labelAr: band.labelAr,
                  minPercent: band.minPercent,
                  maxPercent: band.maxPercent,
                  displayOrder: index,
                })),
              });
              created.policies += 1;
            }
          }
        }

        // ---- Fee structures (only amounts the admin sent) -----------
        for (const feeType of dto.feeTypes ?? []) {
          const nameAr = feeType.nameAr.trim();
          if (!nameAr) continue;
          const existing = await tx.feeStructures.findFirst({
            where: {
              schoolId,
              academicYearId: year.id,
              scope: 'School',
              feeType: nameAr,
            },
            select: { id: true },
          });
          if (existing) {
            reused.feeStructures += 1;
            continue;
          }
          await tx.feeStructures.create({
            data: {
              schoolId,
              academicYearId: year.id,
              scope: 'School',
              feeType: nameAr,
              title: nameAr,
              titleAr: nameAr,
              amount: feeType.amount,
              currency: school.currency,
              installments: 1,
              isActive: true,
              createdBy: actor.userId || null,
            },
          });
          created.feeStructures += 1;
        }

        await tx.auditLogs.create({
          data: {
            userId: actor.userId || null,
            action: 'COUNTRY_TEMPLATE_APPLIED',
            category: 'school-setup',
            resourceType: 'School',
            resourceId: schoolId,
            details: { templateCode: template.code, academicYearId: year.id, created, reused },
          },
        });

        return {
          templateCode: template.code,
          year: {
            id: year.id,
            name: year.name,
            nameAr: year.nameAr ?? '',
            startDate: year.startDate,
            endDate: year.endDate,
            status: year.status,
          },
          counts: created,
          created,
          reused,
        };
      },
      { timeout: 120_000, maxWait: 30_000 },
    );
  }

  private requireAdmin(actor: TemplateActor): void {
    const roles = actor.roles.map((role) => role.toLowerCase());
    if (!roles.some((role) => ADMIN_ROLES.includes(role))) {
      throw new ForbiddenException('قوالب البلد وإعداد المدرسة من صلاحيات إدارة المدرسة فقط');
    }
  }
}

function parseDate(value: string): Date {
  const trimmed = value.trim();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? new Date(`${trimmed}T00:00:00.000Z`)
    : new Date(trimmed);
  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException('تاريخ غير صالح — راجع التواريخ ثم أعد المحاولة');
  }
  return date;
}

function minutesOf(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

function timeOf(minutes: number): string {
  const hours = Math.floor(minutes / 60) % 24;
  const rest = minutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}
