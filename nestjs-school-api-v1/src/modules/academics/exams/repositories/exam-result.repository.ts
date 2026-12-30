import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { Prisma, Grades as PrismaGrade } from '@prisma/client';

export type ExamResultWithRelations = PrismaGrade & {
  students?: {
    id: string;
    users?: { fullName: string; nameAr: string | null } | null;
  } | null;
  exams?: {
    id: string;
    name: string;
    totalMarks: Prisma.Decimal | null;
    passingMarks: Prisma.Decimal | null;
  } | null;
};

export interface ExamResultCreateInput {
  schoolId: string;
  examId: string;
  studentId: string;
  subjectId: string;
  classId?: string;
  maxScore?: number | Prisma.Decimal;
  academicYearId: string;
  teacherId?: string;
  gradeType?: string;
  score: number | Prisma.Decimal;
  gradeLabel?: string | null;
  gradeLabelAr?: string | null;
  gpaValue?: number | Prisma.Decimal | null;
  remarks?: string | null;
  remarksAr?: string | null;
  gradingScaleId?: string | null;
}

export interface ExamResultUpdateInput {
  status?: string;
  approvedBy?: string | null;
  approvedAt?: Date | null;
  publishedBy?: string | null;
  publishedAt?: Date | null;
  rejectionReason?: string | null;
  maxScore?: number | Prisma.Decimal;
  score?: number | Prisma.Decimal;
  gradeLabel?: string | null;
  gradeLabelAr?: string | null;
  gpaValue?: number | Prisma.Decimal | null;
  remarks?: string | null;
  remarksAr?: string | null;
  gradingScaleId?: string | null;
}

@Injectable()
export class ExamResultRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Default include for result queries
   */
  private get defaultInclude(): Prisma.GradesInclude {
    return {
      students: {
        include: {
          users: {
            select: { fullName: true, nameAr: true },
          },
        },
      },
      exams: {
        select: { id: true, name: true, totalMarks: true, passingMarks: true },
      },
    };
  }

  /**
   * Create a new exam result
   */
  async create(
    data: ExamResultCreateInput,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<ExamResultWithRelations> {
    return client.grades.create({
      data: {
        schoolId: data.schoolId,
        examId: data.examId,
        studentId: data.studentId,
        subjectId: data.subjectId,
        classId: data.classId,
        academicYearId: data.academicYearId,
        teacherId: data.teacherId,
        gradeType: data.gradeType,
        // Exam results are born draft like every grade: invisible to the
        // parent/student and no notification until approved + published.
        status: 'draft',
        score: data.score,
        maxScore: data.maxScore,
        gradeLabel: data.gradeLabel,
        gradeLabelAr: data.gradeLabelAr,
        gpaValue: data.gpaValue,
        remarks: data.remarks,
        remarksAr: data.remarksAr,
        gradingScaleId: data.gradingScaleId,
      },
      include: this.defaultInclude,
    }) as Promise<ExamResultWithRelations>;
  }

  /**
   * Find result by ID
   */
  async findById(
    id: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<ExamResultWithRelations | null> {
    return client.grades.findUnique({
      where: { id },
      include: this.defaultInclude,
    }) as Promise<ExamResultWithRelations | null>;
  }

  /**
   * Find result by exam and student
   */
  async findByExamAndStudent(
    examId: string,
    studentId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<ExamResultWithRelations | null> {
    return client.grades.findFirst({
      where: { examId, studentId },
      include: this.defaultInclude,
    }) as Promise<ExamResultWithRelations | null>;
  }

  /**
   * Find all results for an exam
   */
  async findByExam(
    examId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<ExamResultWithRelations[]> {
    return client.grades.findMany({
      where: { examId },
      include: this.defaultInclude,
      orderBy: { score: 'desc' },
    }) as Promise<ExamResultWithRelations[]>;
  }

  /**
   * Find all results for a student
   */
  async findByStudent(
    studentId: string,
    schoolId?: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<ExamResultWithRelations[]> {
    const where: Prisma.GradesWhereInput = { studentId };
    if (schoolId) where.schoolId = schoolId;

    return client.grades.findMany({
      where,
      include: this.defaultInclude,
      orderBy: { createdAt: 'desc' },
    }) as Promise<ExamResultWithRelations[]>;
  }

  /**
   * Update exam result
   */
  async update(
    id: string,
    data: ExamResultUpdateInput,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<ExamResultWithRelations> {
    return client.grades.update({
      where: { id },
      data,
      include: this.defaultInclude,
    }) as Promise<ExamResultWithRelations>;
  }

  /**
   * Upsert exam result (create or update)
   */
  async upsert(
    examId: string,
    studentId: string,
    createData: ExamResultCreateInput,
    updateData: ExamResultUpdateInput,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<ExamResultWithRelations> {
    // Check if exists
    const existing = await this.findByExamAndStudent(examId, studentId, client);

    if (existing) {
      // Re-recording a result invalidates any earlier approval/publish:
      // it returns to draft and disappears from family views until it is
      // approved and published again.
      return this.update(
        existing.id,
        {
          ...updateData,
          status: 'draft',
          approvedBy: null,
          approvedAt: null,
          publishedBy: null,
          publishedAt: null,
          rejectionReason: null,
        } as ExamResultUpdateInput,
        client,
      );
    }

    return this.create(createData, client);
  }

  /**
   * Delete exam result
   */
  async delete(id: string, client: Prisma.TransactionClient = this.prisma): Promise<void> {
    await client.grades.delete({ where: { id } });
  }

  /**
   * Delete all results for an exam
   */
  async deleteByExam(
    examId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<number> {
    const result = await client.grades.deleteMany({ where: { examId } });
    return result.count;
  }

  /**
   * Count results for an exam
   */
  async countByExam(
    examId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<number> {
    return client.grades.count({ where: { examId } });
  }

  /**
   * Get exam statistics (aggregations)
   */
  async getExamAggregations(
    examId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<{
    count: number;
    avgScore: number | null;
    maxScore: number | null;
    minScore: number | null;
  }> {
    const result = await client.grades.aggregate({
      where: { examId },
      _count: { id: true },
      _avg: { score: true },
      _max: { score: true },
      _min: { score: true },
    });

    return {
      count: result._count.id,
      avgScore: result._avg.score ? Number(result._avg.score) : null,
      maxScore: result._max.score ? Number(result._max.score) : null,
      minScore: result._min.score ? Number(result._min.score) : null,
    };
  }

  /**
   * Count passed students for an exam
   */
  async countPassedByExam(
    examId: string,
    passingMarks: number,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<number> {
    return client.grades.count({
      where: {
        examId,
        score: { gte: passingMarks },
      },
    });
  }
}
