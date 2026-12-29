import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { Prisma, HomeworkSubmissions as PrismaSubmission } from '@prisma/client';

export type SubmissionWithRelations = PrismaSubmission & {
  student?: {
    id: string;
    studentCode: string;
    users?: { fullName: string; nameAr: string | null } | null;
  } | null;
  homework?: {
    id: string;
    title: string;
    totalMarks: Prisma.Decimal | null;
    teacherId: string;
    schoolId: string;
  } | null;
  grader?: { fullName: string } | null;
};

export interface SubmissionCreateInput {
  schoolId: string;
  homeworkId: string;
  studentId: string;
  submissionUrl?: string | null;
  submittedText?: string | null;
  isLate: boolean;
}

export interface SubmissionGradeInput {
  marksObtained: Prisma.Decimal;
  feedback?: string | null;
  gradedBy: string;
  gradedAt: Date;
}

export interface SubmissionFindManyOptions {
  homeworkId?: string;
  studentId?: string;
  schoolId?: string;
  isGraded?: boolean;
  isLate?: boolean;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

@Injectable()
export class HomeworkSubmissionRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Default include for submission queries
   */
  private get defaultInclude(): Prisma.HomeworkSubmissionsInclude {
    return {
      student: {
        include: {
          users: {
            select: { fullName: true, nameAr: true },
          },
        },
      },
      homework: {
        select: { id: true, title: true, totalMarks: true, teacherId: true, schoolId: true },
      },
      grader: {
        select: { fullName: true },
      },
    };
  }

  /**
   * Create a new submission
   */
  async create(
    data: SubmissionCreateInput,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<SubmissionWithRelations> {
    return client.homeworkSubmissions.create({
      data: {
        school: { connect: { id: data.schoolId } },
        homework: { connect: { id: data.homeworkId } },
        student: { connect: { id: data.studentId } },
        submissionUrl: data.submissionUrl,
        submittedText: data.submittedText,
        isLate: data.isLate,
      },
      include: this.defaultInclude,
    }) as Promise<SubmissionWithRelations>;
  }

  /**
   * Find submission by ID
   */
  async findById(
    id: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<SubmissionWithRelations | null> {
    return client.homeworkSubmissions.findUnique({
      where: { id },
      include: this.defaultInclude,
    }) as Promise<SubmissionWithRelations | null>;
  }

  /**
   * Find submission by homework and student (unique constraint)
   */
  async findByHomeworkAndStudent(
    homeworkId: string,
    studentId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<SubmissionWithRelations | null> {
    return client.homeworkSubmissions.findUnique({
      where: {
        homeworkId_studentId: { homeworkId, studentId },
      },
      include: this.defaultInclude,
    }) as Promise<SubmissionWithRelations | null>;
  }

  /**
   * Find all submissions for a homework
   */
  async findByHomework(
    homeworkId: string,
    options: { isGraded?: boolean; page?: number; limit?: number } = {},
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<{ data: SubmissionWithRelations[]; total: number }> {
    const { isGraded, page = 1, limit = 50 } = options;

    const where: Prisma.HomeworkSubmissionsWhereInput = { homeworkId };

    if (isGraded !== undefined) {
      where.marksObtained = isGraded ? { not: null } : null;
    }

    const [data, total] = await Promise.all([
      client.homeworkSubmissions.findMany({
        where,
        include: this.defaultInclude,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { submittedAt: 'desc' },
      }) as Promise<SubmissionWithRelations[]>,
      client.homeworkSubmissions.count({ where }),
    ]);

    return { data, total };
  }

  /**
   * Find all submissions by student
   */
  async findByStudent(
    studentId: string,
    schoolId?: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<SubmissionWithRelations[]> {
    const where: Prisma.HomeworkSubmissionsWhereInput = { studentId };
    if (schoolId) where.schoolId = schoolId;

    return client.homeworkSubmissions.findMany({
      where,
      include: this.defaultInclude,
      orderBy: { submittedAt: 'desc' },
    }) as Promise<SubmissionWithRelations[]>;
  }

  /**
   * Find ungraded submissions for a teacher
   */
  async findUngradedByTeacher(
    teacherId: string,
    schoolId?: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<SubmissionWithRelations[]> {
    const where: Prisma.HomeworkSubmissionsWhereInput = {
      marksObtained: null,
      homework: { teacherId },
    };
    if (schoolId) where.schoolId = schoolId;

    return client.homeworkSubmissions.findMany({
      where,
      include: this.defaultInclude,
      orderBy: { submittedAt: 'asc' },
    }) as Promise<SubmissionWithRelations[]>;
  }

  /**
   * Grade a submission
   */
  async grade(
    id: string,
    data: SubmissionGradeInput,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<SubmissionWithRelations> {
    return client.homeworkSubmissions.update({
      where: { id },
      data: {
        marksObtained: data.marksObtained,
        feedback: data.feedback,
        gradedBy: data.gradedBy,
        gradedAt: data.gradedAt,
      },
      include: this.defaultInclude,
    }) as Promise<SubmissionWithRelations>;
  }

  /**
   * Bulk grade submissions
   */
  async bulkGrade(
    submissions: Array<{ id: string } & SubmissionGradeInput>,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<number> {
    const results = await Promise.all(
      submissions.map((sub) =>
        client.homeworkSubmissions.update({
          where: { id: sub.id },
          data: {
            marksObtained: sub.marksObtained,
            feedback: sub.feedback,
            gradedBy: sub.gradedBy,
            gradedAt: sub.gradedAt,
          },
        }),
      ),
    );
    return results.length;
  }

  /**
   * Update submission
   */
  async update(
    id: string,
    data: Partial<{
      submissionUrl: string | null;
      submittedText: string | null;
    }>,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<SubmissionWithRelations> {
    return client.homeworkSubmissions.update({
      where: { id },
      data,
      include: this.defaultInclude,
    }) as Promise<SubmissionWithRelations>;
  }

  /**
   * Delete submission
   */
  async delete(id: string, client: Prisma.TransactionClient = this.prisma): Promise<void> {
    await client.homeworkSubmissions.delete({ where: { id } });
  }

  /**
   * Count submissions
   */
  async count(
    where: Prisma.HomeworkSubmissionsWhereInput,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<number> {
    return client.homeworkSubmissions.count({ where });
  }

  /**
   * Get submission statistics for a school
   */
  async getStats(
    schoolId?: string,
    teacherId?: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<{
    total: number;
    graded: number;
    pending: number;
    late: number;
  }> {
    const where: Prisma.HomeworkSubmissionsWhereInput = {};
    if (schoolId) where.schoolId = schoolId;
    if (teacherId) {
      where.homework = {
        teacherId,
      };
    }

    const [total, graded, late] = await Promise.all([
      client.homeworkSubmissions.count({ where }),
      client.homeworkSubmissions.count({
        where: { ...where, marksObtained: { not: null } },
      }),
      client.homeworkSubmissions.count({
        where: { ...where, isLate: true },
      }),
    ]);

    return {
      total,
      graded,
      pending: total - graded,
      late,
    };
  }

  /**
   * Check if student has submitted homework
   */
  async hasSubmitted(
    homeworkId: string,
    studentId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<boolean> {
    const count = await client.homeworkSubmissions.count({
      where: { homeworkId, studentId },
    });
    return count > 0;
  }
}
