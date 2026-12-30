import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AssessmentActor, requireAdmin } from '../../assessment/services/assessment-actor';
import { normalizeAcademicStatus, rangesOverlap } from '../../academic-lifecycle';
import { CloseAcademicYearDto } from '../dto/year-close.dto';
import {
  PromotionDecision,
  countDecisions,
  decidePromotion,
  decisionReasonAr,
  exceptionToDecision,
  nextGrade,
  sectionSuffix,
  sortGrades,
  validateException,
} from './promotion-calc';

/**
 * Year close + promotion (إغلاق سنة وترحيل).
 *
 * - close-checks: automated pre-close review (grades, certificates,
 *   invoices, library, timetables, students without a result).
 *   Unapproved grades are a hard block; incomplete/unpublished results
 *   block unless the admin explicitly confirms (confirmIncomplete),
 *   which is documented in the close record. Money/library/timetable
 *   findings warn — closing a year never erases debt or history.
 * - promotion-preview: decisions computed from the published
 *   certificate snapshot of the latest term (pass/second_round/fail/
 *   incomplete). Incomplete is never a fail; pass in the school's
 *   last grade graduates.
 * - close: one transaction — target year (+terms) created or reused,
 *   enrollments + placement history for promoted (next grade, same
 *   section when possible) / repeat (same grade) / second-round
 *   (pending 'second_round' enrollment in the next grade), graduates
 *   marked Graduated with no enrollment, optional copy of curriculum /
 *   assignments / timetable drafts / fee structures, source year and
 *   terms closed (archived by status, nothing deleted), and an
 *   auditable close record. Re-closing returns the same record
 *   (idempotent, no duplicate enrollments).
 */

interface PreviewRow {
  studentId: string;
  nameAr: string;
  classId: string | null;
  className: string;
  gradeLevelId: string;
  gradeLevelName: string;
  percentage: number | null;
  resultStatus: string | null;
  hasCertificate: boolean;
  decision: PromotionDecision;
  reasonAr: string;
  nextGradeLevelId: string | null;
}

// Leaf routes that actually exist under school-dashboard
// src/app/[locale]/admin/** (the section folders grades/assessment/
// library/timetables have no index page, so linking to them 404s).
// No locale prefix: the frontend i18n Link adds /ar or /en itself.
const ADMIN_FIX_HREFS = {
  grades: '/admin/grades/review',
  certificates: '/admin/assessment/certificates',
  results: '/admin/assessment/results',
  fees: '/admin/fees-finance',
  library: '/admin/library/borrowings',
  timetables: '/admin/timetables/editor',
} as const;

@Injectable()
export class YearCloseService {
  constructor(private readonly prisma: PrismaService) {}

  requireSchool(schoolId?: string | null): string {
    if (!schoolId) {
      throw new BadRequestException('لم يتم تحديد المدرسة في سياق الطلب');
    }
    return schoolId;
  }

  async closeChecks(schoolId: string, actor: AssessmentActor, yearId: string) {
    requireAdmin(actor);
    const year = await this.loadYear(this.prisma, schoolId, yearId);
    const preview = await this.previewData(this.prisma, schoolId, year);
    const checks = await this.checksData(this.prisma, schoolId, year, preview.rows);
    const copyPreview = await this.copyPreviewCounts(this.prisma, schoolId, year.id);
    const closed = ['closed', 'archived'].includes(normalizeAcademicStatus(year.status));
    return {
      year: yearToApi(year),
      checks,
      canClose: !closed && checks.every((check) => check.status !== 'block'),
      copyPreview,
    };
  }

  async promotionPreview(schoolId: string, actor: AssessmentActor, yearId: string) {
    requireAdmin(actor);
    const year = await this.loadYear(this.prisma, schoolId, yearId);
    const preview = await this.previewData(this.prisma, schoolId, year);
    return {
      year: yearToApi(year),
      lists: {
        promoted: preview.rows.filter((r) => r.decision === 'promoted').map(rowToApi),
        secondRound: preview.rows.filter((r) => r.decision === 'secondRound').map(rowToApi),
        repeat: preview.rows.filter((r) => r.decision === 'repeat').map(rowToApi),
        graduated: preview.rows.filter((r) => r.decision === 'graduated').map(rowToApi),
        incomplete: preview.rows.filter((r) => r.decision === 'incomplete').map(rowToApi),
      },
      counts: preview.counts,
    };
  }

  async closeRecord(schoolId: string, actor: AssessmentActor, yearId: string) {
    requireAdmin(actor);
    await this.loadYear(this.prisma, schoolId, yearId);
    const record = await this.prisma.academicYearCloseRecords.findFirst({
      where: { schoolId, academicYearId: yearId },
      include: { closer: { select: { fullName: true, nameAr: true } } },
    });
    return record ? closeRecordToApi(record) : null;
  }

  async close(schoolId: string, actor: AssessmentActor, yearId: string, dto: CloseAcademicYearDto) {
    requireAdmin(actor);
    if (!actor.userId) {
      throw new BadRequestException('إغلاق السنة يحتاج مستخدمًا مسجلًا مسؤولًا عن الإغلاق');
    }
    return this.prisma.$transaction(
      async (tx: any) => {
        await tx.$queryRaw`SELECT "_id" FROM "schools" WHERE "_id" = ${schoolId}::uuid FOR UPDATE`;
        const year = await this.loadYear(tx, schoolId, yearId);
        await tx.$queryRaw`SELECT "_id" FROM "academicYears" WHERE "_id" = ${year.id}::uuid FOR UPDATE`;

        const existingRecord = await tx.academicYearCloseRecords.findFirst({
          where: { schoolId, academicYearId: year.id },
          include: { closer: { select: { fullName: true, nameAr: true } } },
        });
        if (existingRecord) {
          const targetYear = existingRecord.targetAcademicYearId
            ? await tx.academicYears.findFirst({
                where: { id: existingRecord.targetAcademicYearId, schoolId },
              })
            : null;
          return {
            alreadyClosed: true,
            closeRecord: closeRecordToApi(existingRecord),
            targetYear: targetYear ? yearToApi(targetYear) : null,
            counts: existingRecord.counts,
            copyCounts: existingRecord.copyCounts,
          };
        }
        if (['closed', 'archived'].includes(normalizeAcademicStatus(year.status))) {
          throw new ConflictException(
            'هذه السنة مغلقة أو مؤرشفة بالفعل ولا يوجد لها سجل إغلاق — راجع حالة السنة قبل أي إجراء',
          );
        }

        const preview = await this.previewData(tx, schoolId, year);
        const checks = await this.checksData(tx, schoolId, year, preview.rows);

        // Documented exceptions override computed decisions.
        const exceptions = dto.exceptions ?? [];
        const exceptionByStudent = new Map<string, (typeof exceptions)[number]>();
        const rowByStudent = new Map(preview.rows.map((row) => [row.studentId, row]));
        for (const exception of exceptions) {
          if (exceptionByStudent.has(exception.studentId)) {
            throw new BadRequestException(
              'يوجد استثناءان لنفس الطالب — اترك قرارًا واحدًا لكل طالب',
            );
          }
          const row = rowByStudent.get(exception.studentId);
          if (!row) {
            throw new BadRequestException(
              'أحد الاستثناءات لطالب غير موجود في هذه السنة — راجع قائمة الترحيل ثم أعد المحاولة',
            );
          }
          const error = validateException(
            exception.decision,
            row.nextGradeLevelId !== null,
            exception.reasonAr,
          );
          if (error) throw new BadRequestException(error);
          exceptionByStudent.set(exception.studentId, exception);
          row.decision = exceptionToDecision(exception.decision);
          row.reasonAr = `استثناء موثق: ${exception.reasonAr.trim()}`;
        }
        const counts = countDecisions(preview.rows.map((row) => row.decision));

        // Hard block: unapproved grades can never be confirmed away.
        const unapproved = checks.find((check) => check.key === 'grades_unapproved');
        if (unapproved && unapproved.count > 0) {
          throw new BadRequestException(
            `لا يمكن إغلاق السنة: توجد ${unapproved.count} درجة غير معتمدة أو غير منشورة — اعتمد الدرجات وانشرها أولًا`,
          );
        }
        if (counts.incomplete > 0 && !dto.confirmIncomplete) {
          throw new BadRequestException(
            `يوجد ${counts.incomplete} طالب بلا نتيجة مكتملة — أكمل نتائجهم أو أكّد الإغلاق صراحة مع توثيق التأكيد في سجل الإغلاق`,
          );
        }

        const targetYear = await this.resolveTargetYear(tx, schoolId, year, dto);
        const copyCounts = await this.copyIntoTargetYear(
          tx,
          schoolId,
          year,
          targetYear,
          dto.copy ?? {},
        );
        const enrolled = await this.enrollStudents(
          tx,
          schoolId,
          year,
          targetYear,
          preview.rows,
          actor.userId,
        );

        await tx.academicYears.update({
          where: { id: year.id },
          data: { status: 'closed' },
        });
        // Activate the target only after the source is closed: the
        // database allows one active year (and one active term) at a
        // time. A draft target activates when no other active year
        // remains; its first term becomes the active term.
        if (normalizeAcademicStatus(targetYear.status) === 'draft') {
          const otherActive = await tx.academicYears.findFirst({
            where: { schoolId, deletedAt: null, status: 'active' },
            select: { id: true },
          });
          if (!otherActive) {
            // updateMany: the target year may have been created in
            // this same transaction, so it is not visible to the
            // tenant guard's outside-transaction ownership lookup.
            await tx.academicYears.updateMany({
              where: { id: targetYear.id, schoolId },
              data: { status: 'active' },
            });
            targetYear.status = 'active';
            const firstTerm = await tx.academicTerms.findFirst({
              where: { schoolId, academicYearId: targetYear.id, isDeleted: false },
              orderBy: { startDate: 'asc' },
              select: { id: true },
            });
            if (firstTerm) {
              await tx.academicTerms.updateMany({
                where: { id: firstTerm.id, schoolId },
                data: { status: 'active' },
              });
            }
          }
        }
        await tx.academicTerms.updateMany({
          where: { schoolId, academicYearId: year.id, status: { in: ['active', 'draft'] } },
          data: { status: 'closed' },
        });

        const record = await tx.academicYearCloseRecords.create({
          data: {
            schoolId,
            academicYearId: year.id,
            targetAcademicYearId: targetYear.id,
            closedBy: actor.userId,
            counts,
            exceptions: exceptions.map((exception) => ({
              studentId: exception.studentId,
              decision: exception.decision,
              reasonAr: exception.reasonAr.trim(),
            })),
            copyCounts: { ...copyCounts, enrolled },
            checksSnapshot: checks,
            confirmIncomplete: Boolean(dto.confirmIncomplete),
          },
          include: { closer: { select: { fullName: true, nameAr: true } } },
        });
        await tx.auditLogs.create({
          data: {
            userId: actor.userId,
            action: 'ACADEMIC_YEAR_CLOSED',
            category: 'academic',
            resourceType: 'AcademicYear',
            resourceId: year.id,
            details: {
              schoolId,
              targetAcademicYearId: targetYear.id,
              counts,
              exceptionsCount: exceptions.length,
              confirmIncomplete: Boolean(dto.confirmIncomplete),
            },
          },
        });

        return {
          alreadyClosed: false,
          closeRecord: closeRecordToApi(record),
          targetYear: yearToApi(targetYear),
          counts,
          copyCounts: record.copyCounts,
        };
      },
      { timeout: 120_000, maxWait: 30_000 },
    );
  }

  // ------------------------------------------------------------------
  // Loading + preview + checks
  // ------------------------------------------------------------------

  private async loadYear(client: any, schoolId: string, yearId: string) {
    const year = await client.academicYears.findFirst({
      where: { id: yearId, schoolId, deletedAt: null },
    });
    if (!year) {
      throw new NotFoundException('السنة الدراسية غير موجودة في هذه المدرسة');
    }
    return year;
  }

  private async previewData(client: any, schoolId: string, year: any) {
    const [grades, enrollments, certificates] = await Promise.all([
      client.gradeLevels.findMany({
        where: { schoolId, isDeleted: false },
        orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
      }),
      client.studentAcademicYears.findMany({
        where: { schoolId, academicYearId: year.id, studentId: { not: null } },
        include: {
          students: {
            select: {
              id: true,
              status: true,
              isDeleted: true,
              users: { select: { fullName: true, nameAr: true } },
            },
          },
          classes: { select: { id: true, name: true, nameAr: true } },
          gradeLevels: { select: { id: true, name: true, nameAr: true } },
        },
      }),
      client.certificates.findMany({
        where: { schoolId, academicYearId: year.id, status: 'published' },
        include: { academicTerms: { select: { endDate: true } } },
        orderBy: [{ version: 'asc' }, { publishedAt: 'asc' }],
      }),
    ]);

    // Latest published certificate per student: latest term end wins,
    // then highest version (re-publish supersedes within a term).
    const certByStudent = new Map<string, any>();
    for (const cert of certificates) {
      const current = certByStudent.get(cert.studentId);
      const certKey = `${cert.academicTerms?.endDate?.toISOString() ?? ''}|${String(cert.version).padStart(6, '0')}`;
      const currentKey = current
        ? `${current.academicTerms?.endDate?.toISOString() ?? ''}|${String(current.version).padStart(6, '0')}`
        : '';
      if (!current || certKey > currentKey) certByStudent.set(cert.studentId, cert);
    }

    interface StudentSeed {
      studentId: string;
      nameAr: string;
      classId: string | null;
      className: string;
      gradeLevelId: string;
      gradeLevelName: string;
    }
    let seeds: StudentSeed[] = enrollments
      .filter(
        (row: any) => row.students && !row.students.isDeleted && row.students.status === 'Active',
      )
      .map((row: any) => ({
        studentId: row.studentId,
        nameAr: row.students.users?.nameAr?.trim() || row.students.users?.fullName || '',
        classId: row.classId ?? null,
        className: row.classes?.nameAr?.trim() || row.classes?.name || '',
        gradeLevelId: row.gradeLevelId,
        gradeLevelName: row.gradeLevels?.nameAr?.trim() || row.gradeLevels?.name || '',
      }));

    if (seeds.length === 0) {
      // Schools that never placed students by year: fall back to the
      // student's current grade/class (same fallback as assessment).
      const students = await client.students.findMany({
        where: { schoolId, isDeleted: false, status: 'Active', gradeLevelId: { not: null } },
        include: {
          users: { select: { fullName: true, nameAr: true } },
          classes: { select: { id: true, name: true, nameAr: true } },
          gradeLevels: { select: { id: true, name: true, nameAr: true } },
        },
      });
      seeds = students.map((student: any) => ({
        studentId: student.id,
        nameAr: student.users?.nameAr?.trim() || student.users?.fullName || '',
        classId: student.classId ?? null,
        className: student.classes?.nameAr?.trim() || student.classes?.name || '',
        gradeLevelId: student.gradeLevelId,
        gradeLevelName: student.gradeLevels?.nameAr?.trim() || student.gradeLevels?.name || '',
      }));
    }

    const sortedGrades = sortGrades(grades);
    const rows: PreviewRow[] = seeds
      .map((seed) => {
        const cert = certByStudent.get(seed.studentId);
        const next = nextGrade(sortedGrades, seed.gradeLevelId);
        const decision = decidePromotion(cert?.resultStatus ?? null, next !== null);
        return {
          ...seed,
          percentage: cert?.percent != null ? Number(cert.percent) : null,
          resultStatus: cert?.resultStatus ?? null,
          hasCertificate: Boolean(cert),
          decision,
          reasonAr: decisionReasonAr(decision, cert?.resultStatus ?? null),
          nextGradeLevelId: next?.id ?? null,
        };
      })
      .sort((a, b) => a.nameAr.localeCompare(b.nameAr, 'ar'));

    return { rows, counts: countDecisions(rows.map((row) => row.decision)) };
  }

  private async checksData(client: any, schoolId: string, year: any, rows: PreviewRow[]) {
    const now = new Date();
    const [unapprovedGrades, openInvoices, overdueBorrows, unpublishedTimetables] =
      await Promise.all([
        client.grades.count({
          where: {
            schoolId,
            academicYearId: year.id,
            isDeleted: false,
            status: { in: ['draft', 'pending_approval', 'rejected'] },
          },
        }),
        client.feeInvoices.findMany({
          where: {
            schoolId,
            academicYearId: year.id,
            isVoided: false,
            status: { in: ['Open', 'Partial', 'Overdue'] },
            balanceAmount: { gt: 0 },
          },
          select: { status: true, dueDate: true },
        }),
        client.borrowRecords.count({
          where: {
            schoolId,
            returnDate: null,
            expectedReturnDate: { lt: now },
          },
        }),
        client.timetableVersions.count({
          where: {
            schoolId,
            academicYearId: year.id,
            status: { in: ['draft', 'approved'] },
          },
        }),
      ]);

    const withoutCertificate = rows.filter((row) => !row.hasCertificate).length;
    const incomplete = rows.filter((row) => row.decision === 'incomplete').length;
    const overdueInvoices = openInvoices.filter(
      (invoice: any) => invoice.status === 'Overdue' || new Date(invoice.dueDate) < now,
    ).length;

    const check = (
      key: string,
      labelAr: string,
      count: number,
      blocking: boolean,
      detailAr: string,
      fixHref: string,
    ) => ({
      key,
      labelAr,
      status: count === 0 ? 'ok' : blocking ? 'block' : 'warn',
      count,
      detailAr,
      fixHref,
    });

    return [
      check(
        'grades_unapproved',
        'درجات ناقصة أو غير معتمدة',
        unapprovedGrades,
        true,
        unapprovedGrades === 0
          ? 'كل درجات السنة معتمدة ومنشورة'
          : `${unapprovedGrades} درجة ما زالت مسودة أو بانتظار الاعتماد أو مرفوضة — الاعتماد والنشر شرط صلب قبل الإغلاق`,
        ADMIN_FIX_HREFS.grades,
      ),
      check(
        'certificates_unpublished',
        'شهادات غير منشورة',
        withoutCertificate,
        true,
        withoutCertificate === 0
          ? 'كل طلاب السنة لهم شهادة منشورة'
          : `${withoutCertificate} طالب بلا شهادة منشورة في هذه السنة — انشر الشهادات أو أكّد الإغلاق صراحة`,
        ADMIN_FIX_HREFS.certificates,
      ),
      check(
        'students_without_result',
        'طلاب بلا نتيجة مكتملة',
        incomplete,
        true,
        incomplete === 0
          ? 'كل طالب له نتيجة مكتملة (ترحيل أو دور ثانٍ أو إعادة أو تخرج)'
          : `${incomplete} طالب نتيجته ناقصة أو غير منشورة — لن يُحسب راسبًا، وسيبقى بلا تسكين في السنة الجديدة إن أكّدت الإغلاق`,
        ADMIN_FIX_HREFS.results,
      ),
      check(
        'invoices_open',
        'فواتير مفتوحة أو متأخرة',
        openInvoices.length,
        false,
        openInvoices.length === 0
          ? 'لا توجد فواتير مفتوحة على هذه السنة'
          : `${openInvoices.length} فاتورة مفتوحة منها ${overdueInvoices} متأخرة — المديونية تبقى كما هي بعد الإغلاق ولا تُحذف`,
        ADMIN_FIX_HREFS.fees,
      ),
      check(
        'library_overdue',
        'إعارات مكتبة متأخرة',
        overdueBorrows,
        false,
        overdueBorrows === 0
          ? 'لا توجد إعارات متأخرة'
          : `${overdueBorrows} إعارة تجاوزت موعد الإرجاع — تابع إرجاعها مع الطلاب`,
        ADMIN_FIX_HREFS.library,
      ),
      check(
        'timetables_unpublished',
        'جداول غير منشورة',
        unpublishedTimetables,
        false,
        unpublishedTimetables === 0
          ? 'كل جداول السنة منشورة أو مؤرشفة'
          : `${unpublishedTimetables} نسخة جدول مسودة أو معتمدة غير منشورة في هذه السنة`,
        ADMIN_FIX_HREFS.timetables,
      ),
    ];
  }

  private async copyPreviewCounts(client: any, schoolId: string, yearId: string) {
    const [curriculum, assignments, timetableDraft, feeStructure] = await Promise.all([
      client.gradeLevelCurriculum.count({ where: { schoolId, academicYearId: yearId } }),
      client.classSubjects.count({ where: { schoolId, academicYearId: yearId } }),
      client.timetableVersions.count({
        where: { schoolId, academicYearId: yearId, status: 'published' },
      }),
      client.feeStructures.count({
        where: { schoolId, academicYearId: yearId, isActive: true },
      }),
    ]);
    return { curriculum, assignments, timetableDraft, feeStructure };
  }

  // ------------------------------------------------------------------
  // Target year + copy + enrollments
  // ------------------------------------------------------------------

  private async resolveTargetYear(
    tx: any,
    schoolId: string,
    sourceYear: any,
    dto: CloseAcademicYearDto,
  ) {
    if (Boolean(dto.targetYear) === Boolean(dto.targetYearId)) {
      throw new BadRequestException(
        'حدد السنة الجديدة المراد الترحيل إليها: إما بيانات سنة جديدة أو اختيار سنة موجودة، لا الاثنين معًا',
      );
    }
    const otherActive = await tx.academicYears.findFirst({
      where: {
        schoolId,
        deletedAt: null,
        status: 'active',
        id: { not: sourceYear.id },
      },
      select: { id: true },
    });

    if (dto.targetYearId) {
      const target = await tx.academicYears.findFirst({
        where: { id: dto.targetYearId, schoolId, deletedAt: null },
      });
      if (!target) {
        throw new NotFoundException('السنة المستهدفة غير موجودة في هذه المدرسة');
      }
      if (target.id === sourceYear.id) {
        throw new BadRequestException('لا يمكن الترحيل إلى نفس السنة المراد إغلاقها');
      }
      if (!['draft', 'active'].includes(normalizeAcademicStatus(target.status))) {
        throw new BadRequestException('السنة المستهدفة مغلقة أو مؤرشفة — اختر سنة مسودة أو نشطة');
      }
      if (new Date(target.startDate) <= new Date(sourceYear.startDate)) {
        throw new BadRequestException('السنة المستهدفة يجب أن تبدأ بعد بداية السنة المراد إغلاقها');
      }
      void otherActive;
      return target;
    }

    const input = dto.targetYear!;
    const startDate = parseDate(input.startDate);
    const endDate = parseDate(input.endDate);
    if (startDate > endDate) {
      throw new BadRequestException('تاريخ بداية السنة الجديدة يجب أن يكون قبل تاريخ نهايتها');
    }
    if (startDate <= new Date(sourceYear.startDate) || endDate <= new Date(sourceYear.endDate)) {
      throw new BadRequestException('السنة الجديدة يجب أن تبدأ وتنتهي بعد السنة المراد إغلاقها');
    }
    const years = await tx.academicYears.findMany({
      where: { schoolId, deletedAt: null },
      select: { nameAr: true, name: true, startDate: true, endDate: true },
    });
    const clash = years.find((year: any) =>
      rangesOverlap(startDate, endDate, new Date(year.startDate), new Date(year.endDate)),
    );
    if (clash) {
      throw new BadRequestException(
        `تواريخ السنة الجديدة تتداخل مع سنة موجودة (${clash.nameAr?.trim() || clash.name}) — عدّل التواريخ أو اختر السنة الموجودة كسنة مستهدفة`,
      );
    }
    if (!input.terms?.length) {
      throw new BadRequestException('السنة الجديدة تحتاج ترمًا واحدًا على الأقل');
    }
    const terms = input.terms.map((term) => ({
      name: term.name.trim(),
      nameAr: term.nameAr.trim(),
      startDate: parseDate(term.startDate),
      endDate: parseDate(term.endDate),
    }));
    for (const term of terms) {
      if (term.startDate > term.endDate) {
        throw new BadRequestException(`تواريخ ترم «${term.nameAr}» غير صحيحة`);
      }
      if (term.startDate < startDate || term.endDate > endDate) {
        throw new BadRequestException(`ترم «${term.nameAr}» خارج تواريخ السنة الجديدة`);
      }
    }
    for (let i = 0; i < terms.length; i++) {
      for (let j = i + 1; j < terms.length; j++) {
        if (
          rangesOverlap(terms[i].startDate, terms[i].endDate, terms[j].startDate, terms[j].endDate)
        ) {
          throw new BadRequestException(
            `ترما «${terms[i].nameAr}» و«${terms[j].nameAr}» متداخلان في التواريخ`,
          );
        }
      }
    }

    void otherActive;
    // Created as draft; activated after the source year closes (one
    // active year per school is enforced by the database).
    const status = 'draft';
    const target = await tx.academicYears.create({
      data: {
        schoolId,
        name: input.name.trim(),
        nameAr: input.nameAr.trim(),
        startDate,
        endDate,
        status,
      },
    });
    await tx.academicTerms.createMany({
      data: terms.map((term) => ({
        schoolId,
        academicYearId: target.id,
        ...term,
        status,
      })),
    });
    return target;
  }

  private async copyIntoTargetYear(
    tx: any,
    schoolId: string,
    sourceYear: any,
    targetYear: any,
    copy: NonNullable<CloseAcademicYearDto['copy']>,
  ) {
    const counts = {
      curriculum: 0,
      assignments: 0,
      timetableVersions: 0,
      timetableEntries: 0,
      timetableEntriesSkipped: 0,
      feeStructures: 0,
    };
    const [sourceTerms, targetTerms] = await Promise.all([
      tx.academicTerms.findMany({
        where: { schoolId, academicYearId: sourceYear.id, isDeleted: false },
        orderBy: { startDate: 'asc' },
      }),
      tx.academicTerms.findMany({
        where: { schoolId, academicYearId: targetYear.id, isDeleted: false },
        orderBy: { startDate: 'asc' },
      }),
    ]);
    const mapTermId = (termId: string | null): string | null => {
      if (!termId) return null;
      if (sourceTerms.length !== targetTerms.length) return null;
      const index = sourceTerms.findIndex((term: any) => term.id === termId);
      return index >= 0 ? targetTerms[index].id : null;
    };

    if (copy.curriculum) {
      const [sourceRows, existingRows] = await Promise.all([
        tx.gradeLevelCurriculum.findMany({
          where: { schoolId, academicYearId: sourceYear.id },
        }),
        tx.gradeLevelCurriculum.findMany({
          where: { schoolId, academicYearId: targetYear.id },
          select: { gradeLevelId: true, subjectId: true },
        }),
      ]);
      const existing = new Set(
        existingRows.map((row: any) => `${row.gradeLevelId}|${row.subjectId}`),
      );
      const toCreate = sourceRows
        .filter((row: any) => !existing.has(`${row.gradeLevelId}|${row.subjectId}`))
        .map((row: any) => ({
          schoolId,
          gradeLevelId: row.gradeLevelId,
          academicYearId: targetYear.id,
          subjectId: row.subjectId,
          weeklyPeriods: row.weeklyPeriods,
          weight: row.weight,
          maxScore: row.maxScore,
          passMark: row.passMark,
          countsInTotal: row.countsInTotal,
          isElective: row.isElective,
          displayOrder: row.displayOrder,
        }));
      if (toCreate.length) {
        const result = await tx.gradeLevelCurriculum.createMany({
          data: toCreate,
          skipDuplicates: true,
        });
        counts.curriculum = result.count;
      }
    }

    // Old assignment id -> target assignment id (for timetable copy).
    const assignmentMap = new Map<string, string>();
    if (copy.assignments || copy.timetableDraft) {
      const sourceAssignments = await tx.classSubjects.findMany({
        where: { schoolId, academicYearId: sourceYear.id },
        include: { assistants: { select: { teacherId: true } } },
      });
      const targetAssignments = await tx.classSubjects.findMany({
        where: { schoolId, academicYearId: targetYear.id },
        select: { id: true, classId: true, subjectId: true, termId: true },
      });
      const targetByKey = new Map<string, string>(
        targetAssignments.map((row: any) => [
          `${row.classId}|${row.subjectId}|${row.termId ?? ''}`,
          row.id,
        ]),
      );
      for (const assignment of sourceAssignments) {
        const termId = mapTermId(assignment.termId);
        const key = `${assignment.classId}|${assignment.subjectId}|${termId ?? ''}`;
        const existingId = targetByKey.get(key);
        if (existingId) {
          assignmentMap.set(assignment.id, existingId);
          continue;
        }
        if (!copy.assignments) continue;
        const created = await tx.classSubjects.create({
          data: {
            schoolId,
            classId: assignment.classId,
            subjectId: assignment.subjectId,
            teacherId: assignment.teacherId,
            academicYearId: targetYear.id,
            termId,
            weeklyPeriods: assignment.weeklyPeriods,
          },
        });
        assignmentMap.set(assignment.id, created.id);
        targetByKey.set(key, created.id);
        counts.assignments += 1;
        if (assignment.assistants?.length) {
          await tx.classSubjectAssistants.createMany({
            data: assignment.assistants.map((assistant: any) => ({
              schoolId,
              classSubjectId: created.id,
              teacherId: assistant.teacherId,
            })),
            skipDuplicates: true,
          });
        }
      }
    }

    if (copy.timetableDraft) {
      const published = await tx.timetableVersions.findMany({
        where: { schoolId, academicYearId: sourceYear.id, status: 'published' },
        include: { entries: true },
        orderBy: [{ classId: 'asc' }, { versionNumber: 'desc' }],
      });
      // Latest published version per class+term scope only.
      const seenScopes = new Set<string>();
      for (const version of published) {
        const scope = `${version.classId}|${version.termId ?? ''}`;
        if (seenScopes.has(scope)) continue;
        seenScopes.add(scope);
        const termId = mapTermId(version.termId);
        const latest = await tx.timetableVersions.findFirst({
          where: {
            schoolId,
            classId: version.classId,
            academicYearId: targetYear.id,
            termId,
          },
          orderBy: { versionNumber: 'desc' },
          select: { versionNumber: true },
        });
        const draft = await tx.timetableVersions.create({
          data: {
            schoolId,
            classId: version.classId,
            academicYearId: targetYear.id,
            termId,
            dayStructureId: version.dayStructureId,
            status: 'draft',
            versionNumber: (latest?.versionNumber ?? 0) + 1,
            basedOnVersionId: version.id,
          },
        });
        counts.timetableVersions += 1;
        const entries: any[] = [];
        for (const entry of version.entries) {
          const teachingAssignmentId = assignmentMap.get(entry.teachingAssignmentId);
          if (!teachingAssignmentId) {
            counts.timetableEntriesSkipped += 1;
            continue;
          }
          entries.push({
            schoolId,
            versionId: draft.id,
            dayOfWeek: entry.dayOfWeek,
            periodOrder: entry.periodOrder,
            teachingAssignmentId,
            subjectId: entry.subjectId,
            teacherId: entry.teacherId,
            roomId: entry.roomId,
          });
        }
        if (entries.length) {
          const result = await tx.timetableVersionEntries.createMany({
            data: entries,
            skipDuplicates: true,
          });
          counts.timetableEntries += result.count;
        }
      }
    }

    if (copy.feeStructure) {
      const [sourceRows, existingRows] = await Promise.all([
        tx.feeStructures.findMany({
          where: { schoolId, academicYearId: sourceYear.id, isActive: true },
        }),
        tx.feeStructures.findMany({
          where: { schoolId, academicYearId: targetYear.id },
          select: {
            scope: true,
            gradeLevelId: true,
            classId: true,
            feeType: true,
            title: true,
          },
        }),
      ]);
      const keyOf = (row: any) =>
        `${row.scope}|${row.gradeLevelId ?? ''}|${row.classId ?? ''}|${row.feeType}|${row.title}`;
      const existing = new Set(existingRows.map(keyOf));
      const toCreate = sourceRows
        .filter((row: any) => !existing.has(keyOf(row)))
        .map((row: any) => ({
          schoolId,
          academicYearId: targetYear.id,
          gradeLevelId: row.gradeLevelId,
          classId: row.classId,
          scope: row.scope,
          feeType: row.feeType,
          title: row.title,
          titleAr: row.titleAr,
          amount: row.amount,
          currency: row.currency,
          installments: row.installments,
          isActive: true,
        }));
      if (toCreate.length) {
        const result = await tx.feeStructures.createMany({ data: toCreate });
        counts.feeStructures = result.count;
      }
    }

    return counts;
  }

  private async enrollStudents(
    tx: any,
    schoolId: string,
    sourceYear: any,
    targetYear: any,
    rows: PreviewRow[],
    actorId: string,
  ) {
    const enrolled = {
      promoted: 0,
      repeat: 0,
      secondRound: 0,
      graduated: 0,
      incomplete: 0,
      existingSkipped: 0,
    };
    const [classes, existingEnrollments, occupancyRows] = await Promise.all([
      tx.classes.findMany({
        where: { schoolId, isDeleted: false },
        orderBy: { name: 'asc' },
      }),
      tx.studentAcademicYears.findMany({
        where: { schoolId, academicYearId: targetYear.id, studentId: { not: null } },
        select: { studentId: true },
      }),
      tx.studentAcademicYears.groupBy({
        by: ['classId'],
        where: {
          schoolId,
          academicYearId: targetYear.id,
          placementStatus: 'assigned',
          classId: { not: null },
        },
        _count: { _all: true },
      }),
    ]);
    const existingStudents = new Set(existingEnrollments.map((row: any) => row.studentId));
    const occupancy = new Map<string, number>(
      occupancyRows.map((row: any) => [row.classId, row._count._all]),
    );
    const classesByGrade = new Map<string, any[]>();
    for (const klass of classes) {
      const list = classesByGrade.get(klass.gradeLevelId) ?? [];
      list.push(klass);
      classesByGrade.set(klass.gradeLevelId, list);
    }
    const hasCapacity = (klass: any) =>
      klass.maxStudents === null || (occupancy.get(klass.id) ?? 0) < klass.maxStudents;
    const pickClass = (row: PreviewRow, targetGradeLevelId: string): any | null => {
      const candidates = classesByGrade.get(targetGradeLevelId) ?? [];
      if (row.decision === 'repeat' && row.classId) {
        const same = candidates.find((klass) => klass.id === row.classId);
        if (same && hasCapacity(same)) return same;
      }
      const suffix = sectionSuffix(row.className);
      if (suffix) {
        const sameSection = candidates.find(
          (klass) =>
            sectionSuffix(klass.nameAr?.trim() || klass.name) === suffix && hasCapacity(klass),
        );
        if (sameSection) return sameSection;
      }
      return null;
    };

    // The target year activates right after the source closes (when
    // no other active year remains), so a target containing today is
    // the current year for the student projection.
    const targetIsCurrent =
      new Date(targetYear.startDate) <= new Date() && new Date(targetYear.endDate) >= new Date();

    const enrollmentsToCreate: any[] = [];
    const historyToCreate: any[] = [];

    for (const row of rows) {
      if (row.decision === 'incomplete') {
        enrolled.incomplete += 1;
        continue;
      }
      if (row.decision === 'graduated') {
        await tx.students.update({
          where: { id: row.studentId },
          data: { status: 'Graduated', classId: null },
        });
        await tx.studentAcademicYears.updateMany({
          where: { schoolId, academicYearId: sourceYear.id, studentId: row.studentId },
          data: { status: 'Graduated' },
        });
        historyToCreate.push({
          studentId: row.studentId,
          schoolId,
          academicYearId: sourceYear.id,
          gradeLevelId: row.gradeLevelId,
          previousClassId: row.classId,
          newClassId: null,
          action: 'graduate',
          reason: row.reasonAr,
          effectiveDate: new Date(sourceYear.endDate),
          actorId,
        });
        enrolled.graduated += 1;
        continue;
      }
      if (existingStudents.has(row.studentId)) {
        enrolled.existingSkipped += 1;
        continue;
      }

      const targetGradeLevelId =
        row.decision === 'repeat' ? row.gradeLevelId : (row.nextGradeLevelId ?? row.gradeLevelId);
      const klass = row.decision === 'secondRound' ? null : pickClass(row, targetGradeLevelId);
      if (klass) occupancy.set(klass.id, (occupancy.get(klass.id) ?? 0) + 1);

      enrollmentsToCreate.push({
        studentId: row.studentId,
        schoolId,
        academicYearId: targetYear.id,
        gradeLevelId: targetGradeLevelId,
        classId: klass?.id ?? null,
        status: 'Active',
        placementStatus:
          row.decision === 'secondRound' ? 'second_round' : klass ? 'assigned' : 'pending',
      });
      historyToCreate.push({
        studentId: row.studentId,
        schoolId,
        academicYearId: targetYear.id,
        gradeLevelId: targetGradeLevelId,
        previousClassId: row.classId,
        newClassId: klass?.id ?? null,
        action:
          row.decision === 'promoted'
            ? 'promote'
            : row.decision === 'repeat'
              ? 'repeat'
              : 'second_round',
        reason: row.reasonAr,
        effectiveDate: new Date(targetYear.startDate),
        actorId,
      });
      if (targetIsCurrent) {
        await tx.students.update({
          where: { id: row.studentId },
          data: { gradeLevelId: targetGradeLevelId, classId: klass?.id ?? null },
        });
      }
      enrolled[row.decision] += 1;
    }

    if (enrollmentsToCreate.length) {
      await tx.studentAcademicYears.createMany({
        data: enrollmentsToCreate,
        skipDuplicates: true,
      });
    }
    if (historyToCreate.length) {
      await tx.studentPlacementHistory.createMany({ data: historyToCreate });
    }
    return enrolled;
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

function yearToApi(year: any) {
  return {
    id: year.id,
    name: year.name,
    nameAr: year.nameAr ?? '',
    startDate: year.startDate,
    endDate: year.endDate,
    status: normalizeAcademicStatus(year.status),
  };
}

function rowToApi(row: PreviewRow) {
  return {
    studentId: row.studentId,
    nameAr: row.nameAr,
    className: row.className,
    gradeLevelName: row.gradeLevelName,
    percentage: row.percentage,
    status: row.decision,
    reasonAr: row.reasonAr,
  };
}

function closeRecordToApi(record: any) {
  return {
    id: record.id,
    academicYearId: record.academicYearId,
    targetAcademicYearId: record.targetAcademicYearId ?? null,
    closedBy: record.closedBy ?? null,
    closedByName: record.closer?.nameAr?.trim() || record.closer?.fullName || '',
    closedAt: record.closedAt,
    counts: record.counts,
    exceptions: record.exceptions,
    copyCounts: record.copyCounts,
    checksSnapshot: record.checksSnapshot,
    confirmIncomplete: record.confirmIncomplete,
  };
}
