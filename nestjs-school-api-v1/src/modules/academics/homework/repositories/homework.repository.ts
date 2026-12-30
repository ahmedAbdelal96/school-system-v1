import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { Prisma, Homework as PrismaHomework } from '@prisma/client';

export type HomeworkWithRelations = PrismaHomework & {
  subject?: { id: string; name: string; nameAr: string | null } | null;
  class?: { id: string; name: string; nameAr: string | null } | null;
  teacher?: {
    users?: { fullName: string; nameAr: string | null } | null;
  } | null;
  _count?: { submissions: number } | null;
};

export interface HomeworkCreateInput {
  schoolId: string;
  subjectId: string;
  classId: string;
  teacherId: string;
  title: string;
  titleAr?: string | null;
  description: string;
  attachmentUrl?: string | null;
  dueDate: Date;
  totalMarks?: Prisma.Decimal | null;
  termId?: string | null;
  classSubjectId?: string | null;
  componentId?: string | null;
}

export interface HomeworkUpdateInput {
  title?: string;
  titleAr?: string | null;
  description?: string;
  attachmentUrl?: string | null;
  dueDate?: Date;
  totalMarks?: Prisma.Decimal | null;
  termId?: string | null;
  classSubjectId?: string | null;
  componentId?: string | null;
}

export interface HomeworkFindManyOptions {
  schoolId?: string;
  subjectId?: string;
  classId?: string;
  teacherId?: string;
  status?: 'active' | 'overdue' | 'completed';
  search?: string;
  dueDateFrom?: Date;
  dueDateTo?: Date;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

@Injectable()
export class HomeworkRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Default include for homework queries
   */
  private get defaultInclude(): Prisma.HomeworkInclude {
    return {
      subject: {
        select: { id: true, name: true, nameAr: true },
      },
      class: {
        select: { id: true, name: true, nameAr: true },
      },
      teacher: {
        include: {
          users: {
            select: { fullName: true, nameAr: true },
          },
        },
      },
      _count: {
        select: { submissions: true },
      },
    };
  }

  /**
   * Create a new homework assignment
   */
  async create(
    data: HomeworkCreateInput,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<HomeworkWithRelations> {
    return client.homework.create({
      data: {
        schoolId: data.schoolId,
        subjectId: data.subjectId,
        classId: data.classId,
        teacherId: data.teacherId,
        title: data.title,
        titleAr: data.titleAr,
        description: data.description,
        attachmentUrl: data.attachmentUrl,
        dueDate: data.dueDate,
        totalMarks: data.totalMarks,
        termId: data.termId ?? null,
        classSubjectId: data.classSubjectId ?? null,
        componentId: data.componentId ?? null,
      },
      include: this.defaultInclude,
    }) as Promise<HomeworkWithRelations>;
  }

  /**
   * Find homework by ID
   */
  async findById(
    id: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<HomeworkWithRelations | null> {
    return client.homework.findUnique({
      where: { id },
      include: this.defaultInclude,
    }) as Promise<HomeworkWithRelations | null>;
  }

  /**
   * Find homework by ID (without relations for validation)
   */
  async findByIdSimple(
    id: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<PrismaHomework | null> {
    return client.homework.findUnique({
      where: { id },
    });
  }

  /**
   * Find many homework assignments with filtering and pagination
   */
  async findMany(
    options: HomeworkFindManyOptions,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<{ data: HomeworkWithRelations[]; total: number }> {
    const {
      schoolId,
      subjectId,
      classId,
      teacherId,
      status,
      search,
      dueDateFrom,
      dueDateTo,
      page = 1,
      limit = 10,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = options;

    const where: Prisma.HomeworkWhereInput = {};

    if (schoolId) where.schoolId = schoolId;
    if (subjectId) where.subjectId = subjectId;
    if (classId) where.classId = classId;
    if (teacherId) where.teacherId = teacherId;

    // Status filtering
    if (status) {
      const now = new Date();
      switch (status) {
        case 'active':
          where.dueDate = { gte: now };
          break;
        case 'overdue':
          {
            const existingAnd = Array.isArray(where.AND) ? where.AND : where.AND ? [where.AND] : [];
            where.AND = [...existingAnd, { dueDate: { lt: now } }, { submissions: { none: {} } }];
          }
          break;
        case 'completed':
          where.submissions = { some: {} };
          break;
      }
    }

    if (dueDateFrom || dueDateTo) {
      where.dueDate = {
        ...(typeof where.dueDate === 'object' ? where.dueDate : {}),
        ...(dueDateFrom ? { gte: dueDateFrom } : {}),
        ...(dueDateTo ? { lte: dueDateTo } : {}),
      };
    }

    // Search
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { titleAr: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { subject: { is: { name: { contains: search, mode: 'insensitive' } } } },
        { subject: { is: { nameAr: { contains: search, mode: 'insensitive' } } } },
        { class: { is: { name: { contains: search, mode: 'insensitive' } } } },
        { class: { is: { nameAr: { contains: search, mode: 'insensitive' } } } },
        {
          teacher: {
            is: {
              users: {
                is: {
                  OR: [
                    { fullName: { contains: search, mode: 'insensitive' } },
                    { nameAr: { contains: search, mode: 'insensitive' } },
                    { email: { contains: search, mode: 'insensitive' } },
                  ],
                },
              },
            },
          },
        },
      ];
    }

    const [data, total] = await Promise.all([
      client.homework.findMany({
        where,
        include: this.defaultInclude,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: this.buildOrderBy(sortBy, sortOrder),
      }) as Promise<HomeworkWithRelations[]>,
      client.homework.count({ where }),
    ]);

    return { data, total };
  }

  /**
   * Find homework by class
   */
  async findByClass(
    classId: string,
    schoolId?: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<HomeworkWithRelations[]> {
    const where: Prisma.HomeworkWhereInput = { classId };

    if (schoolId) where.schoolId = schoolId;

    return client.homework.findMany({
      where,
      include: this.defaultInclude,
      orderBy: { dueDate: 'asc' },
    }) as Promise<HomeworkWithRelations[]>;
  }

  /**
   * Find upcoming homework for a student (not submitted, not overdue)
   */
  async findUpcomingForStudent(
    classId: string,
    studentId: string,
    schoolId: string,
    limitCount = 10,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<HomeworkWithRelations[]> {
    const now = new Date();
    return client.homework.findMany({
      where: {
        classId,
        schoolId,
        dueDate: { gt: now },
        submissions: {
          none: { studentId },
        },
      },
      include: this.defaultInclude,
      orderBy: { dueDate: 'asc' },
      take: limitCount,
    }) as Promise<HomeworkWithRelations[]>;
  }

  /**
   * Find overdue homework for a student (not submitted, past due)
   */
  async findOverdueForStudent(
    classId: string,
    studentId: string,
    schoolId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<HomeworkWithRelations[]> {
    const now = new Date();
    return client.homework.findMany({
      where: {
        classId,
        schoolId,
        dueDate: { lt: now },
        submissions: {
          none: { studentId },
        },
      },
      include: this.defaultInclude,
      orderBy: { dueDate: 'desc' },
    }) as Promise<HomeworkWithRelations[]>;
  }

  /**
   * Update homework
   */
  async update(
    id: string,
    data: HomeworkUpdateInput,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<HomeworkWithRelations> {
    return client.homework.update({
      where: { id },
      data,
      include: this.defaultInclude,
    }) as Promise<HomeworkWithRelations>;
  }

  /**
   * Delete homework (hard delete - no soft delete in current schema)
   */
  async delete(id: string, client: Prisma.TransactionClient = this.prisma): Promise<void> {
    await client.homework.delete({ where: { id } });
  }

  /**
   * Count homework by criteria
   */
  async count(
    where: Prisma.HomeworkWhereInput,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<number> {
    return client.homework.count({ where });
  }

  /**
   * Get homework statistics for a school
   */
  async getStats(
    schoolId?: string,
    teacherId?: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<{
    total: number;
    active: number;
    overdue: number;
  }> {
    const where: Prisma.HomeworkWhereInput = {};
    if (schoolId) where.schoolId = schoolId;
    if (teacherId) where.teacherId = teacherId;

    const now = new Date();

    const [total, active, overdue] = await Promise.all([
      client.homework.count({ where }),
      client.homework.count({
        where: { ...where, dueDate: { gt: now } },
      }),
      client.homework.count({
        where: { ...where, dueDate: { lt: now } },
      }),
    ]);

    return { total, active, overdue };
  }

  /**
   * Get homework with class student count for completion rate
   */
  async findWithStudentCount(
    schoolId?: string,
    teacherId?: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<
    Array<{
      id: string;
      submissionCount: number;
      studentCount: number;
    }>
  > {
    const where: Prisma.HomeworkWhereInput = {};
    if (schoolId) where.schoolId = schoolId;
    if (teacherId) where.teacherId = teacherId;

    const homework = await client.homework.findMany({
      where,
      select: {
        id: true,
        _count: { select: { submissions: true } },
        class: {
          select: {
            _count: { select: { students: true } },
          },
        },
      },
    });

    return homework.map((hw) => ({
      id: hw.id,
      submissionCount: hw._count?.submissions || 0,
      studentCount: hw.class?._count?.students || 0,
    }));
  }

  /**
   * Build order by clause
   */
  private buildOrderBy(
    sortBy: string,
    sortOrder: 'asc' | 'desc',
  ): Prisma.HomeworkOrderByWithRelationInput {
    const orderByMap: Record<string, Prisma.HomeworkOrderByWithRelationInput> = {
      createdAt: { createdAt: sortOrder },
      dueDate: { dueDate: sortOrder },
      title: { title: sortOrder },
      totalMarks: { totalMarks: sortOrder },
    };

    return orderByMap[sortBy] || { createdAt: sortOrder };
  }
}
