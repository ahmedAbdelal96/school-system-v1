import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { Prisma, Exams as PrismaExam } from '@prisma/client';

export type ExamWithRelations = PrismaExam & {
  school?: { id: string; name: string } | null;
  subject?: { id: string; name: string; nameAr: string | null } | null;
  class?: { id: string; name: string; nameAr: string | null } | null;
  academicYear?: { id: string; name: string } | null;
  gradingScales?: Array<{ id: string; name: string }>;
  _count?: { grades: number } | null;
};

export interface ExamCreateInput {
  schoolId: string;
  subjectId: string;
  classId: string;
  academicYearId: string;
  type: string;
  name: string;
  nameAr?: string | null;
  examDate: Date;
  startTime: Date;
  endTime: Date;
  duration: number;
  totalMarks: number | Prisma.Decimal;
  passingMarks: number | Prisma.Decimal;
  room?: string | null;
  instructions?: string | null;
  termId?: string | null;
  classSubjectId?: string | null;
  componentId?: string | null;
}

export interface ExamUpdateInput {
  subjectId?: string;
  classId?: string;
  academicYearId?: string;
  type?: string;
  name?: string;
  nameAr?: string | null;
  examDate?: Date;
  startTime?: Date;
  endTime?: Date;
  duration?: number;
  totalMarks?: number | Prisma.Decimal;
  passingMarks?: number | Prisma.Decimal;
  room?: string | null;
  instructions?: string | null;
  termId?: string | null;
  classSubjectId?: string | null;
  componentId?: string | null;
}

export interface ExamFindManyOptions {
  schoolId?: string;
  subjectId?: string;
  classId?: string;
  academicYearId?: string;
  examType?: string;
  fromDate?: Date;
  toDate?: Date;
  upcomingOnly?: boolean;
  search?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  includeRelations?: boolean;
}

@Injectable()
export class ExamRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Default include for exam queries
   */
  private get defaultInclude(): Prisma.ExamsInclude {
    return {
      school: {
        select: { id: true, name: true },
      },
      subject: {
        select: { id: true, name: true, nameAr: true },
      },
      class: {
        select: { id: true, name: true, nameAr: true },
      },
      academicYear: {
        select: { id: true, name: true },
      },
      gradingScales: {
        select: { id: true, name: true },
      },
      _count: {
        select: { grades: true },
      },
    };
  }

  /**
   * Create a new exam
   */
  async create(
    data: ExamCreateInput,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<ExamWithRelations> {
    return client.exams.create({
      data: {
        schoolId: data.schoolId,
        subjectId: data.subjectId,
        classId: data.classId,
        academicYearId: data.academicYearId,
        type: data.type as any,
        name: data.name,
        nameAr: data.nameAr,
        examDate: data.examDate,
        startTime: data.startTime,
        endTime: data.endTime,
        duration: data.duration,
        totalMarks: data.totalMarks,
        passingMarks: data.passingMarks,
        room: data.room,
        instructions: data.instructions,
        termId: data.termId ?? null,
        classSubjectId: data.classSubjectId ?? null,
        componentId: data.componentId ?? null,
      },
      include: this.defaultInclude,
    }) as Promise<ExamWithRelations>;
  }

  /**
   * Find exam by ID
   */
  async findById(
    id: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<ExamWithRelations | null> {
    return client.exams.findUnique({
      where: { id },
      include: this.defaultInclude,
    }) as Promise<ExamWithRelations | null>;
  }

  /**
   * Find exam by ID with school filter
   */
  async findByIdAndSchool(
    id: string,
    schoolId?: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<ExamWithRelations | null> {
    const where: Prisma.ExamsWhereInput = { id };
    if (schoolId) where.schoolId = schoolId;

    return client.exams.findFirst({
      where,
      include: this.defaultInclude,
    }) as Promise<ExamWithRelations | null>;
  }

  /**
   * Find exam by ID (simple - for validation)
   */
  async findByIdSimple(
    id: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<PrismaExam | null> {
    return client.exams.findUnique({
      where: { id },
    });
  }

  /**
   * Find many exams with filtering and pagination
   */
  async findMany(
    options: ExamFindManyOptions,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<{ data: ExamWithRelations[]; total: number }> {
    const {
      schoolId,
      subjectId,
      classId,
      academicYearId,
      examType,
      fromDate,
      toDate,
      upcomingOnly,
      search,
      page = 1,
      limit = 10,
      sortBy = 'examDate',
      sortOrder = 'asc',
      includeRelations = true,
    } = options;

    const where: Prisma.ExamsWhereInput = {};

    if (schoolId) where.schoolId = schoolId;
    if (subjectId) where.subjectId = subjectId;
    if (classId) where.classId = classId;
    if (academicYearId) where.academicYearId = academicYearId;
    if (examType) where.type = examType as any;

    // Date filtering
    if (fromDate || toDate || upcomingOnly) {
      where.examDate = {};
      if (fromDate) where.examDate.gte = fromDate;
      if (toDate) where.examDate.lte = toDate;
      if (upcomingOnly) where.examDate.gte = new Date();
    }

    // Search
    if (search) {
      const normalizedSearch = search.trim();

      where.OR = [
        { name: { contains: normalizedSearch, mode: 'insensitive' } },
        { nameAr: { contains: normalizedSearch, mode: 'insensitive' } },
        { instructions: { contains: normalizedSearch, mode: 'insensitive' } },
        {
          subject: {
            is: {
              OR: [
                { name: { contains: normalizedSearch, mode: 'insensitive' } },
                { nameAr: { contains: normalizedSearch, mode: 'insensitive' } },
              ],
            },
          },
        },
        {
          class: {
            is: {
              OR: [
                { name: { contains: normalizedSearch, mode: 'insensitive' } },
                { nameAr: { contains: normalizedSearch, mode: 'insensitive' } },
              ],
            },
          },
        },
      ];
    }

    const include = includeRelations ? this.defaultInclude : undefined;

    const [data, total] = await Promise.all([
      client.exams.findMany({
        where,
        include,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: this.buildOrderBy(sortBy, sortOrder),
      }) as Promise<ExamWithRelations[]>,
      client.exams.count({ where }),
    ]);

    return { data, total };
  }

  /**
   * Find upcoming exams by class
   */
  async findUpcomingByClass(
    classId: string,
    schoolId?: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<ExamWithRelations[]> {
    const where: Prisma.ExamsWhereInput = {
      classId,
      examDate: { gte: new Date() },
    };
    if (schoolId) where.schoolId = schoolId;

    return client.exams.findMany({
      where,
      include: this.defaultInclude,
      orderBy: { examDate: 'asc' },
    }) as Promise<ExamWithRelations[]>;
  }

  /**
   * Update exam
   */
  async update(
    id: string,
    data: ExamUpdateInput,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<ExamWithRelations> {
    // Remove undefined values
    const cleanData = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined));

    return client.exams.update({
      where: { id },
      data: cleanData,
      include: this.defaultInclude,
    }) as Promise<ExamWithRelations>;
  }

  /**
   * Delete exam
   */
  async delete(id: string, client: Prisma.TransactionClient = this.prisma): Promise<void> {
    await client.exams.delete({ where: { id } });
  }

  /**
   * Count exams
   */
  async count(
    where: Prisma.ExamsWhereInput,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<number> {
    return client.exams.count({ where });
  }

  /**
   * Count results for an exam
   */
  async countResults(
    examId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<number> {
    return client.grades.count({ where: { examId } });
  }

  /**
   * Get exam statistics
   */
  async getStats(
    schoolId?: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<{
    total: number;
    upcoming: number;
    completed: number;
  }> {
    const where: Prisma.ExamsWhereInput = {};
    if (schoolId) where.schoolId = schoolId;

    const now = new Date();

    const [total, upcoming] = await Promise.all([
      client.exams.count({ where }),
      client.exams.count({
        where: { ...where, examDate: { gte: now } },
      }),
    ]);

    return {
      total,
      upcoming,
      completed: total - upcoming,
    };
  }

  /**
   * Build order by clause
   */
  private buildOrderBy(
    sortBy: string,
    sortOrder: 'asc' | 'desc',
  ): Prisma.ExamsOrderByWithRelationInput {
    const orderByMap: Record<string, Prisma.ExamsOrderByWithRelationInput> = {
      examDate: { examDate: sortOrder },
      createdAt: { createdAt: sortOrder },
      name: { name: sortOrder },
      totalMarks: { totalMarks: sortOrder },
    };

    return orderByMap[sortBy] || { examDate: sortOrder };
  }
}
