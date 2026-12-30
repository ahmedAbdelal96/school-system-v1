import { Injectable, Inject, BadRequestException, Optional } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { Decimal } from '@prisma/client/runtime/library';
import { PrismaService } from '../../../../../database/prisma/prisma.service';
import { ParentValidationService } from '../parent-validation.service';
import { StudentCurrentPlacementService } from '../../../students/services/student-current-placement.service';

export interface ChildGrade {
  id: string;
  subjectName: string;
  subjectNameAr: string | null;
  examName: string | null;
  examType: string | null;
  score: number;
  maxScore: number;
  percentage: number;
  gradeLabel: string | null;
  gpa: number | null;
  teacherName: string | null;
  date: string;
  status: string;
  remarks: string | null;
}

export interface ChildGradesSummary {
  studentId: string;
  studentName: string;
  totalGrades: number;
  averageScore: number;
  averagePercentage: number;
  gpa: number | null;
  bySubject: {
    subjectId: string;
    subjectName: string;
    subjectNameAr: string | null;
    gradesCount: number;
    averageScore: number;
    averagePercentage: number;
  }[];
  recentGrades: ChildGrade[];
}

export interface ChildGradesResponse {
  data: ChildGrade[];
  total: number;
  page: number;
  limit: number;
  summary: {
    averageScore: number;
    averagePercentage: number;
    highestScore: number;
    lowestScore: number;
  };
}

// Helper to convert Decimal to number
function toNumber(value: Decimal | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'number') return value;
  return value.toNumber();
}

@Injectable()
export class ChildGradesService {
  private readonly CACHE_PREFIX = 'parent_dashboard:grades';
  private readonly CACHE_TTL = 120000; // 2 minutes

  constructor(
    private readonly prisma: PrismaService,
    private readonly validationService: ParentValidationService,
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
    @Optional() private readonly currentPlacement?: StudentCurrentPlacementService,
  ) {}

  /**
   * Get all grades for a child
   */
  async getChildGrades(
    parentUserId: string,
    schoolId: string,
    studentId: string,
    query: {
      subjectId?: string;
      examType?: string;
      academicYearId?: string;
      termId?: string;
      page?: number;
      limit?: number;
    },
  ): Promise<ChildGradesResponse> {
    // Validate parent has access
    await this.validationService.validateParentHasChild(parentUserId, studentId, schoolId);

    const { subjectId, examType, academicYearId, termId, page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;

    const where: any = {
      studentId,
      schoolId,
      isDeleted: false,
      // Parents only ever see published grades — never draft, pending,
      // approved-but-unpublished, or rejected ones.
      status: 'published',
    };

    if (subjectId) where.subjectId = subjectId;
    if (examType) where.examType = examType;
    if (academicYearId) where.academicYearId = academicYearId;
    const termRange = await this.resolveTermRange(schoolId, academicYearId, termId);
    if (termRange) {
      where.AND = [
        ...(where.AND || []),
        {
          OR: [
            {
              exams: {
                examDate: {
                  gte: termRange.from,
                  lte: termRange.to,
                },
              },
            },
            {
              createdAt: {
                gte: termRange.from,
                lte: termRange.to,
              },
            },
          ],
        },
      ];
    }

    const [grades, total] = await Promise.all([
      this.prisma.grades.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          subjects: {
            select: { name: true, nameAr: true },
          },
          exams: {
            select: { name: true, type: true },
          },
          users: {
            select: { fullName: true },
          },
        },
      }),
      this.prisma.grades.count({ where }),
    ]);

    const data: ChildGrade[] = grades.map((g) => {
      const score = toNumber(g.score);
      const maxScore = toNumber(g.maxScore) || 100;
      return {
        id: g.id,
        subjectName: g.subjects?.name || '',
        subjectNameAr: g.subjects?.nameAr || null,
        examName: g.exams?.name || null,
        examType: g.exams?.type || g.examType || null,
        score,
        maxScore,
        percentage: maxScore > 0 ? Math.round((score / maxScore) * 100) : 0,
        gradeLabel: g.gradeLabel || null,
        gpa: g.gpaValue ? toNumber(g.gpaValue) : null,
        teacherName: g.users?.fullName || null,
        date: g.createdAt?.toISOString().split('T')[0] || '',
        status: g.status || 'published',
        remarks: g.remarks || null,
      };
    });

    // Calculate summary
    const scores = data.map((g) => g.score);
    const percentages = data.map((g) => g.percentage);

    return {
      data,
      total,
      page,
      limit,
      summary: {
        averageScore:
          scores.length > 0
            ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
            : 0,
        averagePercentage:
          percentages.length > 0
            ? Math.round(percentages.reduce((a, b) => a + b, 0) / percentages.length)
            : 0,
        highestScore: scores.length > 0 ? Math.max(...scores) : 0,
        lowestScore: scores.length > 0 ? Math.min(...scores) : 0,
      },
    };
  }

  /**
   * Get grades summary for a child
   */
  async getChildGradesSummary(
    parentUserId: string,
    schoolId: string,
    studentId: string,
    academicYearId?: string,
    termId?: string,
  ): Promise<ChildGradesSummary> {
    await this.validationService.validateParentHasChild(parentUserId, studentId, schoolId);

    const cacheKey = `${this.CACHE_PREFIX}:${schoolId}:${studentId}:summary:${academicYearId || 'all'}:${termId || 'all'}`;
    const cached = await this.cacheManager.get<ChildGradesSummary>(cacheKey);
    if (cached) return cached;

    // Get student info
    const student = await this.prisma.students.findFirst({
      where: { id: studentId, schoolId, isDeleted: false },
      include: {
        users: { select: { fullName: true } },
      },
    });

    const where: any = {
      studentId,
      schoolId,
      isDeleted: false,
      status: 'published',
    };
    if (academicYearId) where.academicYearId = academicYearId;
    const termRange = await this.resolveTermRange(schoolId, academicYearId, termId);
    if (termRange) {
      where.AND = [
        ...(where.AND || []),
        {
          OR: [
            {
              exams: {
                examDate: {
                  gte: termRange.from,
                  lte: termRange.to,
                },
              },
            },
            {
              createdAt: {
                gte: termRange.from,
                lte: termRange.to,
              },
            },
          ],
        },
      ];
    }

    // Get all grades
    const grades = await this.prisma.grades.findMany({
      where,
      include: {
        subjects: { select: { id: true, name: true, nameAr: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Calculate overall stats
    const scores = grades.map((g) => toNumber(g.score));
    const percentages = grades.map((g) => {
      const score = toNumber(g.score);
      const maxScore = toNumber(g.maxScore) || 100;
      return maxScore > 0 ? (score / maxScore) * 100 : 0;
    });
    const gpas = grades.filter((g) => g.gpaValue !== null).map((g) => toNumber(g.gpaValue));

    // Group by subject
    const bySubjectMap = new Map<string, { grades: typeof grades; subject: any }>();
    for (const grade of grades) {
      if (!grade.subjects) continue;
      const key = grade.subjects.id;
      if (!bySubjectMap.has(key)) {
        bySubjectMap.set(key, { grades: [], subject: grade.subjects });
      }
      bySubjectMap.get(key)!.grades.push(grade);
    }

    const bySubject = Array.from(bySubjectMap.entries()).map(([subjectId, data]) => {
      const subjectScores = data.grades.map((g) => toNumber(g.score));
      const subjectPercentages = data.grades.map((g) => {
        const score = toNumber(g.score);
        const maxScore = toNumber(g.maxScore) || 100;
        return maxScore > 0 ? (score / maxScore) * 100 : 0;
      });

      return {
        subjectId,
        subjectName: data.subject.name,
        subjectNameAr: data.subject.nameAr,
        gradesCount: data.grades.length,
        averageScore:
          subjectScores.length > 0
            ? Math.round((subjectScores.reduce((a, b) => a + b, 0) / subjectScores.length) * 10) /
              10
            : 0,
        averagePercentage:
          subjectPercentages.length > 0
            ? Math.round(subjectPercentages.reduce((a, b) => a + b, 0) / subjectPercentages.length)
            : 0,
      };
    });

    const result: ChildGradesSummary = {
      studentId,
      studentName: student?.users?.fullName || '',
      totalGrades: grades.length,
      averageScore:
        scores.length > 0
          ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
          : 0,
      averagePercentage:
        percentages.length > 0
          ? Math.round(percentages.reduce((a, b) => a + b, 0) / percentages.length)
          : 0,
      gpa:
        gpas.length > 0
          ? Math.round((gpas.reduce((a, b) => a + b, 0) / gpas.length) * 100) / 100
          : null,
      bySubject,
      recentGrades: grades.slice(0, 5).map((g) => {
        const score = toNumber(g.score);
        const maxScore = toNumber(g.maxScore) || 100;
        return {
          id: g.id,
          subjectName: g.subjects?.name || '',
          subjectNameAr: g.subjects?.nameAr || null,
          examName: null,
          examType: g.examType || null,
          score,
          maxScore,
          percentage: maxScore > 0 ? Math.round((score / maxScore) * 100) : 0,
          gradeLabel: g.gradeLabel || null,
          gpa: g.gpaValue ? toNumber(g.gpaValue) : null,
          teacherName: null,
          date: g.createdAt?.toISOString().split('T')[0] || '',
          status: g.status || 'published',
          remarks: g.remarks || null,
        };
      }),
    };

    await this.cacheManager.set(cacheKey, result, this.CACHE_TTL);

    return result;
  }

  /**
   * Get child's class ranking (optional feature)
   */
  async getChildClassRanking(
    parentUserId: string,
    schoolId: string,
    studentId: string,
    academicYearId?: string,
    termId?: string,
  ): Promise<{
    rank: number;
    totalStudents: number;
    percentile: number;
    averageGrade: number;
    classAverage: number;
  }> {
    await this.validationService.validateParentHasChild(parentUserId, studentId, schoolId);

    const student = await this.prisma.students.findFirst({
      where: { id: studentId, schoolId, isDeleted: false },
      select: { classId: true },
    });

    const placement = this.currentPlacement
      ? await this.currentPlacement.getForStudent(studentId, schoolId)
      : null;
    const currentClassId = this.currentPlacement ? placement?.classId : student?.classId;

    if (!currentClassId) {
      return {
        rank: 0,
        totalStudents: 0,
        percentile: 0,
        averageGrade: 0,
        classAverage: 0,
      };
    }

    const where: any = { isDeleted: false, status: 'published' };
    where.schoolId = schoolId;
    if (academicYearId) where.academicYearId = academicYearId;
    const termRange = await this.resolveTermRange(schoolId, academicYearId, termId);
    if (termRange) {
      where.AND = [
        ...(where.AND || []),
        {
          OR: [
            {
              exams: {
                examDate: {
                  gte: termRange.from,
                  lte: termRange.to,
                },
              },
            },
            {
              createdAt: {
                gte: termRange.from,
                lte: termRange.to,
              },
            },
          ],
        },
      ];
    }

    // Get all students in class with their grades
    const classStudents = await this.prisma.students.findMany({
      where: {
        ...(this.currentPlacement
          ? {
              studentAcademicYears: {
                some: {
                  academicYearId: placement?.academicYearId,
                  classId: currentClassId,
                  status: { in: ['Active', 'Inactive', 'Suspended'] },
                },
              },
            }
          : { classId: currentClassId }),
        schoolId,
        isDeleted: false,
      },
      select: { id: true },
    });

    const studentAverages: { studentId: string; average: number }[] = [];

    for (const s of classStudents) {
      const grades = await this.prisma.grades.findMany({
        where: { ...where, studentId: s.id },
        select: { score: true, maxScore: true },
      });

      if (grades.length === 0) continue;

      const percentages = grades.map((g) => {
        const score = toNumber(g.score);
        const maxScore = toNumber(g.maxScore) || 100;
        return maxScore > 0 ? (score / maxScore) * 100 : 0;
      });
      const avg = percentages.reduce((a, b) => a + b, 0) / percentages.length;

      studentAverages.push({ studentId: s.id, average: avg });
    }

    // Sort by average (descending)
    studentAverages.sort((a, b) => b.average - a.average);

    const currentStudentAvg = studentAverages.find((s) => s.studentId === studentId);
    const rank = studentAverages.findIndex((s) => s.studentId === studentId) + 1;
    const totalStudents = studentAverages.length;

    const classAverage =
      studentAverages.length > 0
        ? studentAverages.reduce((a, b) => a + b.average, 0) / studentAverages.length
        : 0;

    return {
      rank: rank || totalStudents,
      totalStudents,
      percentile:
        totalStudents > 0 ? Math.round(((totalStudents - rank + 1) / totalStudents) * 100) : 0,
      averageGrade: Math.round((currentStudentAvg?.average || 0) * 10) / 10,
      classAverage: Math.round(classAverage * 10) / 10,
    };
  }

  private async resolveTermRange(
    schoolId: string,
    academicYearId?: string,
    termId?: string,
  ): Promise<{ from: Date; to: Date } | null> {
    if (!termId) {
      return null;
    }

    const term = await this.prisma.academicTerms.findFirst({
      where: {
        id: termId,
        schoolId,
        isDeleted: false,
        ...(academicYearId ? { academicYearId } : {}),
      },
      select: {
        startDate: true,
        endDate: true,
        academicYearId: true,
      },
    });

    if (!term) {
      throw new BadRequestException('Academic term not found for the selected school scope');
    }

    if (academicYearId && term.academicYearId !== academicYearId) {
      throw new BadRequestException('termId does not belong to academicYearId');
    }

    return {
      from: this.startOfDay(term.startDate),
      to: this.endOfDay(term.endDate),
    };
  }

  private startOfDay(date: Date): Date {
    const result = new Date(date);
    result.setHours(0, 0, 0, 0);
    return result;
  }

  private endOfDay(date: Date): Date {
    const result = new Date(date);
    result.setHours(23, 59, 59, 999);
    return result;
  }
}
