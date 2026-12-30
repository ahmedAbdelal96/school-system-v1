import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { GovExportDto, UpdateGovColumnsDto } from '../dto/printing.dto';
import {
  GovRow,
  buildGovCsv,
  findMissing,
  govTemplate,
  GOV_TEMPLATES,
  mergeGovColumns,
} from './gov-templates';
import { PrintingActor, requirePrintAdmin } from './printing-actor';

const PREVIEW_LIMIT = 50;
const MISSING_LIMIT = 200;
const EXPORT_LIMIT = 20000;

interface Scope {
  year?: { id: string; name: string; nameAr: string | null } | null;
  term?: { id: string; name: string; nameAr: string | null } | null;
  cls?: { id: string; gradeLevelId: string } | null;
  gradeLevel?: { id: string } | null;
}

/**
 * Government export (مخرجات حكومية): per-school column configuration,
 * preview with an honest missing-data list, and CSV (UTF-8 BOM)
 * export that refuses to silently export incomplete data — missing
 * rows return 422 unless the admin explicitly confirms after seeing
 * the list. Data comes only from real records of this school:
 * active students, published grades, published certificate snapshots.
 * Templates are starting points, never an official accreditation.
 */
@Injectable()
export class GovExportService {
  constructor(private readonly prisma: PrismaService) {}

  async templates(schoolId: string, actor: PrintingActor) {
    requirePrintAdmin(actor);
    const saved = await this.prisma.govExportColumnSettings.findMany({
      where: { schoolId },
    });
    const byTemplate = new Map(saved.map((row) => [row.template, row.columns]));
    return GOV_TEMPLATES.map((template) => {
      const savedColumns = byTemplate.has(template.key)
        ? mergeGovColumns(template, byTemplate.get(template.key))
        : null;
      return {
        key: template.key,
        template: template.key,
        nameAr: template.nameAr,
        descriptionAr: template.descriptionAr,
        defaultColumns: template.defaultColumns,
        savedColumns,
        columns: savedColumns ?? template.defaultColumns,
      };
    });
  }

  async updateColumns(schoolId: string, actor: PrintingActor, dto: UpdateGovColumnsDto) {
    requirePrintAdmin(actor);
    const template = govTemplate(dto.template);
    const columns = mergeGovColumns(template, dto.columns);
    // find+create/update instead of a compound-unique upsert: the
    // central tenant enforcement cannot resolve a compound where.
    const existing = await this.prisma.govExportColumnSettings.findFirst({
      where: { schoolId, template: template.key },
      select: { id: true },
    });
    if (existing) {
      await this.prisma.govExportColumnSettings.update({
        where: { id: existing.id },
        data: { columns: columns as any },
      });
    } else {
      try {
        await this.prisma.govExportColumnSettings.create({
          data: { schoolId, template: template.key, columns: columns as any },
        });
      } catch (error: any) {
        if (error?.code !== 'P2002') throw error;
        const raced = await this.prisma.govExportColumnSettings.findFirst({
          where: { schoolId, template: template.key },
          select: { id: true },
        });
        if (!raced) throw error;
        await this.prisma.govExportColumnSettings.update({
          where: { id: raced.id },
          data: { columns: columns as any },
        });
      }
    }
    return { template: template.key, columns };
  }

  async preview(schoolId: string, actor: PrintingActor, dto: GovExportDto) {
    requirePrintAdmin(actor);
    const { columns, rows, missing } = await this.build(schoolId, dto);
    return {
      columns: columns.filter((column) => column.enabled),
      rows: rows.slice(0, PREVIEW_LIMIT),
      total: rows.length,
      missing: missing.slice(0, MISSING_LIMIT),
      missingCount: missing.length,
    };
  }

  async exportCsv(schoolId: string, actor: PrintingActor, dto: GovExportDto) {
    requirePrintAdmin(actor);
    const { template, columns, rows, missing } = await this.build(schoolId, dto);
    if (missing.length > 0 && dto.confirmMissing !== true) {
      throw new UnprocessableEntityException({
        message: `التصدير ناقص: ${missing.length} بيان غير مكتمل — أكمل البيانات من القائمة، أو أكّد التصدير رغم النقص بعد مراجعتها`,
        code: 'GOV_EXPORT_MISSING_DATA',
        missing: missing.slice(0, MISSING_LIMIT),
        missingCount: missing.length,
        errors: missing.slice(0, MISSING_LIMIT),
      });
    }
    const date = new Date().toISOString().slice(0, 10);
    return {
      fileName: `gov-${template.key}-${date}.csv`,
      content: buildGovCsv(columns, rows),
      total: rows.length,
      missingCount: missing.length,
    };
  }

  // ---- internals ---------------------------------------------------

  private async build(schoolId: string, dto: GovExportDto) {
    const template = govTemplate(dto.template);
    const scope = await this.resolveScope(schoolId, dto);
    const saved = await this.prisma.govExportColumnSettings.findFirst({
      where: { schoolId, template: template.key },
    });
    const columns = mergeGovColumns(template, saved?.columns ?? null);
    const rows =
      template.kind === 'students'
        ? await this.studentRows(schoolId, dto, scope)
        : template.kind === 'grades'
          ? await this.gradeRows(schoolId, dto, scope)
          : await this.resultRows(schoolId, dto, scope);
    if (rows.length > EXPORT_LIMIT) {
      throw new BadRequestException(
        `عدد الصفوف أكبر من ${EXPORT_LIMIT} — ضيّق النطاق بالسنة أو الصف أو الفصل ثم صدّر على دفعات`,
      );
    }
    // Rows carry every template key; the API/CSV expose enabled ones.
    const enabledKeys = new Set(
      columns.filter((column) => column.enabled).map((column) => column.key),
    );
    const projected = rows.map((row) => {
      const out: GovRow = {};
      for (const key of enabledKeys) out[key] = row[key] ?? '';
      if (!('studentName' in out)) out.studentName = row.studentName ?? '';
      return out;
    });
    return { template, columns, rows: projected, missing: findMissing(columns, rows) };
  }

  /** Every supplied id must exist inside this school (404 otherwise). */
  private async resolveScope(schoolId: string, dto: GovExportDto): Promise<Scope> {
    const scope: Scope = {};
    if (dto.academicYearId) {
      scope.year = await this.prisma.academicYears.findFirst({
        where: { id: dto.academicYearId, schoolId, deletedAt: null },
        select: { id: true, name: true, nameAr: true },
      });
      if (!scope.year) {
        throw new NotFoundException('السنة الدراسية غير موجودة في هذه المدرسة');
      }
    }
    if (dto.termId) {
      scope.term = await this.prisma.academicTerms.findFirst({
        where: {
          id: dto.termId,
          schoolId,
          isDeleted: false,
          ...(dto.academicYearId ? { academicYearId: dto.academicYearId } : {}),
        },
        select: { id: true, name: true, nameAr: true },
      });
      if (!scope.term) {
        throw new NotFoundException('الترم غير موجود في هذه المدرسة أو لا يتبع السنة المحددة');
      }
    }
    if (dto.classId) {
      scope.cls = await this.prisma.classes.findFirst({
        where: { id: dto.classId, schoolId, isDeleted: false },
        select: { id: true, gradeLevelId: true },
      });
      if (!scope.cls) {
        throw new NotFoundException('الفصل غير موجود في هذه المدرسة');
      }
    }
    if (dto.gradeLevelId) {
      scope.gradeLevel = await this.prisma.gradeLevels.findFirst({
        where: { id: dto.gradeLevelId, schoolId, isDeleted: false },
        select: { id: true },
      });
      if (!scope.gradeLevel) {
        throw new NotFoundException('الصف غير موجود في هذه المدرسة');
      }
    }
    if (scope.cls && scope.gradeLevel && scope.cls.gradeLevelId !== scope.gradeLevel.id) {
      throw new BadRequestException('الفصل المحدد لا يتبع الصف المحدد — راجع الاختيار');
    }
    return scope;
  }

  private async studentRows(schoolId: string, dto: GovExportDto, scope: Scope): Promise<GovRow[]> {
    const studentSelect = {
      id: true,
      studentCode: true,
      nationalId: true,
      birthDate: true,
      gender: true,
      nationality: true,
      admissionNumber: true,
      status: true,
      classId: true,
      gradeLevelId: true,
      users: { select: { fullName: true, nameAr: true } },
      classes: { select: { name: true, nameAr: true } },
      gradeLevels: { select: { name: true, nameAr: true } },
    } as const;

    // With a year, the yearly placement is authoritative; a school
    // that never placed students falls back to the current class
    // (same rule as assessment). Without a year, current placement.
    if (dto.academicYearId) {
      const placements = await this.prisma.studentAcademicYears.findMany({
        where: {
          schoolId,
          academicYearId: dto.academicYearId,
          studentId: { not: null },
          ...(dto.classId ? { classId: dto.classId } : {}),
          ...(dto.gradeLevelId ? { gradeLevelId: dto.gradeLevelId } : {}),
        },
        include: {
          students: { select: { ...studentSelect, isDeleted: true } },
          classes: { select: { name: true, nameAr: true } },
          gradeLevels: { select: { name: true, nameAr: true } },
        },
      });
      const placed = placements.filter(
        (placement) =>
          placement.students &&
          !placement.students.isDeleted &&
          placement.students.status === 'Active',
      );
      if (placed.length > 0) {
        return placed
          .map((placement) =>
            studentRow(placement.students!, {
              className: displayName(placement.classes),
              gradeLevel: displayName(placement.gradeLevels),
              academicYear: displayName(scope.year),
            }),
          )
          .sort(byStudentName);
      }
    }

    const students = await this.prisma.students.findMany({
      where: {
        schoolId,
        isDeleted: false,
        status: 'Active',
        ...(dto.classId ? { classId: dto.classId } : {}),
        ...(dto.gradeLevelId ? { gradeLevelId: dto.gradeLevelId } : {}),
      },
      select: studentSelect,
    });
    const yearName = scope.year
      ? displayName(scope.year)
      : displayName(
          await this.prisma.academicYears.findFirst({
            where: { schoolId, status: 'active', deletedAt: null },
            orderBy: { startDate: 'desc' },
            select: { name: true, nameAr: true },
          }),
        );
    return students
      .map((student) =>
        studentRow(student, {
          className: displayName(student.classes),
          gradeLevel: displayName(student.gradeLevels),
          academicYear: yearName,
        }),
      )
      .sort(byStudentName);
  }

  private async gradeRows(schoolId: string, dto: GovExportDto, scope: Scope): Promise<GovRow[]> {
    const grades = await this.prisma.grades.findMany({
      where: {
        schoolId,
        isDeleted: false,
        status: 'published',
        studentId: { not: null },
        ...(dto.academicYearId ? { academicYearId: dto.academicYearId } : {}),
        ...(dto.termId ? { termId: dto.termId } : {}),
        ...(dto.classId ? { classId: dto.classId } : {}),
        ...(dto.gradeLevelId ? { classes: { gradeLevelId: dto.gradeLevelId } } : {}),
      },
      include: {
        students: {
          select: {
            nationalId: true,
            birthDate: true,
            users: { select: { fullName: true, nameAr: true } },
            classes: { select: { name: true, nameAr: true } },
            gradeLevels: { select: { name: true, nameAr: true } },
          },
        },
        subjects: { select: { name: true, nameAr: true } },
        classes: {
          select: {
            name: true,
            nameAr: true,
            gradeLevels: { select: { name: true, nameAr: true } },
          },
        },
        academicYears: { select: { name: true, nameAr: true } },
        academicTerms: { select: { name: true, nameAr: true } },
      },
    });
    return grades
      .filter((grade) => grade.students)
      .map((grade) => {
        const student = grade.students!;
        const score = grade.isAbsent
          ? 'غائب'
          : grade.score === null
            ? ''
            : trimNumber(Number(grade.score));
        const maxScore = grade.maxScore === null ? '' : trimNumber(Number(grade.maxScore));
        const percent =
          !grade.isAbsent && grade.score !== null && Number(grade.maxScore) > 0
            ? trimNumber((Number(grade.score) / Number(grade.maxScore)) * 100)
            : '';
        return {
          studentName: displayName(student.users),
          nationalId: student.nationalId ?? '',
          birthDate: formatDate(student.birthDate),
          gradeLevel: displayName(grade.classes?.gradeLevels) || displayName(student.gradeLevels),
          className: displayName(grade.classes) || displayName(student.classes),
          academicYear: displayName(grade.academicYears) || displayName(scope.year),
          term: displayName(grade.academicTerms) || displayName(scope.term),
          subject: displayName(grade.subjects),
          score,
          maxScore,
          percent,
          gradeLabel: grade.gradeLabelAr || grade.gradeLabel || '',
        };
      })
      .sort(byStudentName);
  }

  private async resultRows(schoolId: string, dto: GovExportDto, scope: Scope): Promise<GovRow[]> {
    const certificates = await this.prisma.certificates.findMany({
      where: {
        schoolId,
        status: 'published',
        ...(dto.academicYearId ? { academicYearId: dto.academicYearId } : {}),
        ...(dto.termId ? { termId: dto.termId } : {}),
        ...(dto.classId ? { classId: dto.classId } : {}),
        ...(dto.gradeLevelId ? { gradeLevelId: dto.gradeLevelId } : {}),
      },
      include: {
        students: {
          select: {
            nationalId: true,
            birthDate: true,
            users: { select: { fullName: true, nameAr: true } },
          },
        },
        classes: { select: { name: true, nameAr: true } },
        gradeLevels: { select: { name: true, nameAr: true } },
        academicYears: { select: { name: true, nameAr: true } },
        academicTerms: { select: { name: true, nameAr: true } },
      },
      orderBy: [{ version: 'desc' }],
    });
    // Published status already means current version; keep the newest
    // per student/year/term defensively so a student never duplicates.
    const seen = new Set<string>();
    const rows: GovRow[] = [];
    for (const certificate of certificates) {
      const key = `${certificate.studentId}|${certificate.academicYearId}|${certificate.termId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      rows.push({
        studentName: displayName(certificate.students?.users),
        nationalId: certificate.students?.nationalId ?? '',
        birthDate: formatDate(certificate.students?.birthDate),
        gradeLevel: displayName(certificate.gradeLevels),
        className: displayName(certificate.classes),
        academicYear: displayName(certificate.academicYears) || displayName(scope.year),
        term: displayName(certificate.academicTerms) || displayName(scope.term),
        total: certificate.total === null ? '' : trimNumber(Number(certificate.total)),
        maxTotal: certificate.maxTotal === null ? '' : trimNumber(Number(certificate.maxTotal)),
        percent: certificate.percent === null ? '' : trimNumber(Number(certificate.percent)),
        band: certificate.band ?? '',
        resultStatus: RESULT_STATUS_AR[certificate.resultStatus] ?? certificate.resultStatus,
      });
    }
    return rows.sort(byStudentName);
  }
}

const RESULT_STATUS_AR: Record<string, string> = {
  pass: 'ناجح',
  second_round: 'دور ثانٍ',
  fail: 'راسب',
  incomplete: 'غير مكتمل',
};

function displayName(
  value?: { name?: string | null; nameAr?: string | null; fullName?: string | null } | null,
): string {
  if (!value) return '';
  return value.nameAr?.trim() || value.name?.trim() || value.fullName?.trim() || '';
}

function formatDate(value?: Date | null): string {
  if (!value) return '';
  return new Date(value).toISOString().slice(0, 10);
}

function trimNumber(value: number): string {
  return String(Math.round(value * 100) / 100);
}

function genderAr(value?: string | null): string {
  const text = (value ?? '').trim().toLowerCase();
  if (['male', 'm', 'ذكر'].includes(text)) return 'ذكر';
  if (['female', 'f', 'أنثى', 'انثى'].includes(text)) return 'أنثى';
  return (value ?? '').trim();
}

function studentRow(
  student: any,
  placement: { className: string; gradeLevel: string; academicYear: string },
): GovRow {
  return {
    studentName: displayName(student.users),
    nationalId: student.nationalId ?? '',
    birthDate: formatDate(student.birthDate),
    gender: genderAr(student.gender),
    nationality: student.nationality ?? '',
    gradeLevel: placement.gradeLevel,
    className: placement.className,
    academicYear: placement.academicYear,
    studentCode: student.studentCode ?? '',
    admissionNumber: student.admissionNumber ?? '',
    status: student.status === 'Active' ? 'نشط' : String(student.status ?? ''),
  };
}

function byStudentName(a: GovRow, b: GovRow): number {
  return (a.studentName || '').localeCompare(b.studentName || '', 'ar');
}
