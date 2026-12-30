import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';

/**
 * School-scoped existence checks shared by grade curriculum and teaching
 * assignments. Every identifier from another school is reported as
 * "not found in this school" (404) so ids never leak across tenants.
 * Messages are Arabic and say what to do, for the school admin UI.
 */
@Injectable()
export class CurriculumScopeService {
  constructor(private readonly prisma: PrismaService) {}

  requireSchool(schoolId?: string): string {
    if (!schoolId) {
      throw new BadRequestException('لم يتم تحديد المدرسة في سياق الطلب');
    }
    return schoolId;
  }

  async ensureGradeLevel(schoolId: string, gradeLevelId: string) {
    const gradeLevel = await this.prisma.gradeLevels.findFirst({
      where: { id: gradeLevelId, schoolId, isDeleted: false },
      select: { id: true, name: true, nameAr: true, code: true, displayOrder: true },
    });
    if (!gradeLevel) {
      throw new NotFoundException('الصف غير موجود في هذه المدرسة');
    }
    return gradeLevel;
  }

  async ensureAcademicYear(schoolId: string, academicYearId: string) {
    const year = await this.prisma.academicYears.findFirst({
      where: { id: academicYearId, schoolId, deletedAt: null },
      select: { id: true, name: true, nameAr: true, status: true },
    });
    if (!year) {
      throw new NotFoundException('السنة الدراسية غير موجودة في هذه المدرسة');
    }
    return year;
  }

  async ensureTerm(schoolId: string, academicYearId: string, termId: string) {
    const term = await this.prisma.academicTerms.findFirst({
      where: { id: termId, schoolId, academicYearId, isDeleted: false },
      select: { id: true, name: true, nameAr: true, academicYearId: true },
    });
    if (!term) {
      throw new NotFoundException('الترم غير موجود في هذه المدرسة أو لا يتبع السنة المحددة');
    }
    return term;
  }

  async ensureSubject(schoolId: string, subjectId: string) {
    const subject = await this.prisma.subjects.findFirst({
      where: { id: subjectId, schoolId, isDeleted: false },
      select: { id: true, name: true, nameAr: true, code: true },
    });
    if (!subject) {
      throw new NotFoundException('المادة غير موجودة في هذه المدرسة');
    }
    return subject;
  }

  async ensureClass(schoolId: string, classId: string) {
    const cls = await this.prisma.classes.findFirst({
      where: { id: classId, schoolId, isDeleted: false },
      select: { id: true, name: true, nameAr: true, gradeLevelId: true },
    });
    if (!cls) {
      throw new NotFoundException('الشعبة غير موجودة في هذه المدرسة');
    }
    return cls;
  }

  /** Teacher = a Users row registered in Teachers for this school. */
  async ensureTeacher(schoolId: string, teacherId: string) {
    const teacher = await this.prisma.teachers.findFirst({
      where: { userId: teacherId, schoolId, isDeleted: false },
      select: {
        userId: true,
        users: { select: { id: true, fullName: true, nameAr: true, isDeleted: true } },
      },
    });
    if (!teacher || teacher.users.isDeleted) {
      throw new NotFoundException('المعلم غير موجود في هذه المدرسة');
    }
    return { id: teacher.users.id, fullName: teacher.users.fullName, nameAr: teacher.users.nameAr };
  }

  /** Current active academic year of the school, if any (legacy default). */
  async currentAcademicYearId(schoolId: string): Promise<string | null> {
    const year = await this.prisma.academicYears.findFirst({
      where: { schoolId, status: 'active', deletedAt: null },
      orderBy: { startDate: 'desc' },
      select: { id: true },
    });
    return year?.id ?? null;
  }

  /** Configurable weekly-load warning threshold for the school. */
  async maxTeacherWeeklyPeriods(schoolId: string, override?: number): Promise<number> {
    if (override !== undefined && override !== null) {
      return override;
    }
    const settings = await this.prisma.schoolSettings.findUnique({
      where: { schoolId },
      select: { maxTeacherWeeklyPeriods: true },
    });
    return settings?.maxTeacherWeeklyPeriods ?? 24;
  }
}
