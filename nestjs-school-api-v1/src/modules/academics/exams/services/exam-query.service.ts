import { Injectable } from '@nestjs/common';
import { AppLoggerService } from '../../../../logger/logger.service';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { ExamRepository, ExamWithRelations } from '../repositories/exam.repository';
import { ExamValidationService } from './exam-validation.service';
import { QueryExamsDto } from '../dto';
import { ExamEntity } from '../entities';
import { Prisma } from '@prisma/client';

export interface PaginatedExamsResult {
  exams: ExamEntity[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

@Injectable()
export class ExamQueryService {
  constructor(
    private readonly logger: AppLoggerService,
    private readonly examRepository: ExamRepository,
    private readonly validationService: ExamValidationService,
    private readonly prisma: PrismaService,
  ) {
    this.logger.setContext(ExamQueryService.name);
  }

  /**
   * Find one exam by ID
   */
  async findOne(id: string, currentUserSchoolId?: string): Promise<ExamEntity> {
    const { exam } = await this.validationService.validateExamExists(id, currentUserSchoolId);

    const examWithRelations = await this.examRepository.findById(id);

    return this.mapToEntity(examWithRelations!);
  }

  /**
   * Find all exams with pagination and filtering
   */
  async findAll(
    queryDto: QueryExamsDto,
    currentUserSchoolId?: string,
  ): Promise<PaginatedExamsResult> {
    const {
      page = 1,
      limit = 10,
      search,
      schoolId,
      subjectId,
      classId,
      academicYearId,
      examType,
      fromDate,
      toDate,
      upcomingOnly,
      sortBy = 'examDate',
      sortOrder = 'asc',
      includeRelations = true,
    } = queryDto;

    this.logger.log(`Fetching exams - Page: ${page}, Limit: ${limit}`, 'findAll');

    // Use user's school if not superadmin
    const effectiveSchoolId = currentUserSchoolId || schoolId;

    const { data, total } = await this.examRepository.findMany({
      schoolId: effectiveSchoolId,
      subjectId,
      classId,
      academicYearId,
      examType,
      fromDate: fromDate ? new Date(fromDate) : undefined,
      toDate: toDate ? new Date(toDate) : undefined,
      upcomingOnly,
      search,
      page,
      limit,
      sortBy,
      sortOrder,
      includeRelations,
    });

    const totalPages = Math.ceil(total / limit);

    this.logger.log(`Found ${data.length} exams out of ${total} total`, 'findAll');

    return {
      exams: data.map((exam) => this.mapToEntity(exam)),
      meta: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  /**
   * Find all exams assigned to the authenticated teacher.
   */
  async findTeacherAll(
    queryDto: QueryExamsDto,
    teacherUserId: string,
    schoolId?: string,
  ): Promise<PaginatedExamsResult> {
    const {
      page = 1,
      limit = 10,
      search,
      subjectId,
      classId,
      academicYearId,
      examType,
      fromDate,
      toDate,
      upcomingOnly,
      sortBy = 'examDate',
      sortOrder = 'asc',
      includeRelations = true,
    } = queryDto;

    await this.validationService.validateTeacherExamQueryScope(
      teacherUserId,
      { classId, subjectId },
      schoolId,
    );

    const pairsWhere: Prisma.ClassSubjectsWhereInput = {
      teacherId: teacherUserId,
      ...(schoolId && { schoolId }),
    };

    if (classId) {
      pairsWhere.classId = classId;
    }

    if (subjectId) {
      pairsWhere.subjectId = subjectId;
    }

    const pairs = await this.prisma.classSubjects.findMany({
      where: pairsWhere,
      select: {
        classId: true,
        subjectId: true,
      },
      distinct: ['classId', 'subjectId'],
    });

    if (!pairs.length) {
      return {
        exams: [],
        meta: {
          total: 0,
          page,
          limit,
          totalPages: 0,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      };
    }

    const pairConstraint: Prisma.ExamsWhereInput = {
      OR: pairs.map((pair) => ({
        classId: pair.classId,
        subjectId: pair.subjectId,
      })),
    };

    const searchTerm = search?.trim();
    const searchConstraint = searchTerm
      ? {
          OR: [
            { name: { contains: searchTerm, mode: 'insensitive' as const } },
            { nameAr: { contains: searchTerm, mode: 'insensitive' as const } },
            { instructions: { contains: searchTerm, mode: 'insensitive' as const } },
            {
              subject: {
                is: {
                  OR: [
                    { name: { contains: searchTerm, mode: 'insensitive' as const } },
                    { nameAr: { contains: searchTerm, mode: 'insensitive' as const } },
                  ],
                },
              },
            },
            {
              class: {
                is: {
                  OR: [
                    { name: { contains: searchTerm, mode: 'insensitive' as const } },
                    { nameAr: { contains: searchTerm, mode: 'insensitive' as const } },
                  ],
                },
              },
            },
          ],
        }
      : undefined;

    const where: Prisma.ExamsWhereInput = {
      ...(schoolId && { schoolId }),
      ...(academicYearId && { academicYearId }),
      ...(examType && { type: examType as any }),
      ...(fromDate || toDate || upcomingOnly
        ? {
            examDate: {
              ...(fromDate ? { gte: new Date(fromDate) } : {}),
              ...(toDate ? { lte: new Date(toDate) } : {}),
              ...(upcomingOnly ? { gte: new Date() } : {}),
            },
          }
        : {}),
      AND: searchConstraint ? [pairConstraint, searchConstraint] : [pairConstraint],
    };

    const skip = (page - 1) * limit;
    const orderByMap: Record<string, any> = {
      examDate: { examDate: sortOrder },
      createdAt: { createdAt: sortOrder },
      name: { name: sortOrder },
      totalMarks: { totalMarks: sortOrder },
    };
    const orderBy = orderByMap[sortBy] || { examDate: sortOrder };

    const [teacherExams, total] = await Promise.all([
      this.prisma.exams.findMany({
        where,
        include: includeRelations
          ? {
              school: { select: { id: true, name: true } },
              subject: { select: { id: true, name: true, nameAr: true } },
              class: { select: { id: true, name: true, nameAr: true } },
              academicYear: { select: { id: true, name: true } },
              gradingScales: { select: { id: true, name: true } },
              _count: { select: { grades: true } },
            }
          : undefined,
        skip,
        take: limit,
        orderBy,
      }) as Promise<ExamWithRelations[]>,
      this.prisma.exams.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      exams: teacherExams.map((exam) => this.mapToEntity(exam)),
      meta: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  /**
   * Find a single teacher-owned exam.
   */
  async findTeacherOne(
    id: string,
    teacherUserId: string,
    currentUserSchoolId?: string,
  ): Promise<ExamEntity> {
    await this.validationService.validateTeacherExamOwnership(
      teacherUserId,
      id,
      currentUserSchoolId,
    );

    return this.findOne(id, currentUserSchoolId);
  }

  /**
   * Get upcoming exams by class
   */
  async getUpcomingByClass(classId: string, currentUserSchoolId?: string): Promise<ExamEntity[]> {
    this.logger.log(`Fetching upcoming exams for class: ${classId}`, 'getUpcomingByClass');

    const exams = await this.examRepository.findUpcomingByClass(classId, currentUserSchoolId);

    return exams.map((exam) => this.mapToEntity(exam));
  }

  /**
   * Get upcoming exams by student
   */
  async getUpcomingByStudent(
    studentId: string,
    currentUserSchoolId?: string,
  ): Promise<ExamEntity[]> {
    this.logger.log(`Fetching upcoming exams for student: ${studentId}`, 'getUpcomingByStudent');

    // Get student's class
    const { classId } = await this.validationService.validateStudentExists(
      studentId,
      currentUserSchoolId,
    );

    if (!classId) {
      return []; // Student not assigned to any class
    }

    return this.getUpcomingByClass(classId, currentUserSchoolId);
  }

  /**
   * Map database result to entity
   */
  private mapToEntity(exam: ExamWithRelations): ExamEntity {
    // Get first grading scale if exists
    const gradingScale = exam.gradingScales?.[0];

    return new ExamEntity({
      id: exam.id,
      schoolId: exam.schoolId,
      schoolName: exam.school?.name,
      subjectId: exam.subjectId,
      subjectName: exam.subject?.name,
      subjectNameAr: exam.subject?.nameAr ?? undefined,
      classId: exam.classId,
      className: exam.class?.name,
      academicYearId: exam.academicYearId,
      academicYearName: exam.academicYear?.name,
      examType: exam.type as any,
      name: exam.name,
      nameAr: exam.nameAr ?? undefined,
      examDate: exam.examDate,
      startTime: exam.startTime,
      endTime: exam.endTime,
      duration: exam.duration,
      totalMarks: exam.totalMarks ? Number(exam.totalMarks) : 0,
      passingMarks: exam.passingMarks ? Number(exam.passingMarks) : 0,
      room: exam.room ?? undefined,
      instructions: exam.instructions ?? undefined,
      gradingScaleId: gradingScale?.id,
      gradingScaleName: gradingScale?.name,
      resultsCount: exam._count?.grades,
      createdAt: exam.createdAt,
      updatedAt: exam.updatedAt,
    });
  }
}
