import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { Prisma, ActivityFeedback as PrismaFeedback } from '@prisma/client';

export type FeedbackWithRelations = PrismaFeedback & {
  students?: {
    id: string;
    users?: { fullName: string; nameAr: string | null } | null;
  } | null;
  activities?: {
    id: string;
    name: string;
    nameAr: string | null;
  } | null;
};

export interface FeedbackCreateInput {
  activityId: string;
  schoolId: string;
  studentId: string;
  submittedBy: string;
  feedback: string;
  rating?: number | null;
}

export interface FeedbackUpdateInput {
  feedback?: string;
  rating?: number | null;
}

export interface FeedbackFindManyOptions {
  schoolId: string;
  activityId?: string;
  studentId?: string;
  minRating?: number;
  maxRating?: number;
  page?: number;
  limit?: number;
}

@Injectable()
export class ActivityFeedbackRepository {
  constructor(private readonly prisma: PrismaService) {}

  private get defaultInclude(): Prisma.ActivityFeedbackInclude {
    return {
      students: {
        include: {
          users: {
            select: { fullName: true, nameAr: true },
          },
        },
      },
      activities: {
        select: {
          id: true,
          name: true,
          nameAr: true,
        },
      },
    };
  }

  /**
   * Create feedback
   */
  async create(
    data: FeedbackCreateInput,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<FeedbackWithRelations> {
    return client.activityFeedback.create({
      data: {
        activityId: data.activityId,
        schoolId: data.schoolId,
        studentId: data.studentId,
        submittedBy: data.submittedBy,
        feedback: data.feedback,
        rating: data.rating,
      },
      include: this.defaultInclude,
    }) as Promise<FeedbackWithRelations>;
  }

  /**
   * Find feedback by ID
   */
  async findById(
    id: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<FeedbackWithRelations | null> {
    return client.activityFeedback.findUnique({
      where: { id },
      include: this.defaultInclude,
    }) as Promise<FeedbackWithRelations | null>;
  }

  /**
   * Find feedback by activity and student
   */
  async findByActivityAndStudent(
    activityId: string,
    studentId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<FeedbackWithRelations | null> {
    return client.activityFeedback.findFirst({
      where: { activityId, studentId },
      include: this.defaultInclude,
    }) as Promise<FeedbackWithRelations | null>;
  }

  /**
   * Find many feedback records
   */
  async findMany(
    options: FeedbackFindManyOptions,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<{ data: FeedbackWithRelations[]; total: number }> {
    const { schoolId, activityId, studentId, minRating, maxRating, page = 1, limit = 10 } = options;

    const where: Prisma.ActivityFeedbackWhereInput = { schoolId };
    if (activityId) where.activityId = activityId;
    if (studentId) where.studentId = studentId;

    // Rating filtering
    if (minRating !== undefined || maxRating !== undefined) {
      where.rating = {};
      if (minRating !== undefined) where.rating.gte = minRating;
      if (maxRating !== undefined) where.rating.lte = maxRating;
    }

    const [data, total] = await Promise.all([
      client.activityFeedback.findMany({
        where,
        include: this.defaultInclude,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { submittedAt: 'desc' },
      }) as Promise<FeedbackWithRelations[]>,
      client.activityFeedback.count({ where }),
    ]);

    return { data, total };
  }

  /**
   * Find all feedback for an activity
   */
  async findByActivity(
    activityId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<FeedbackWithRelations[]> {
    return client.activityFeedback.findMany({
      where: { activityId },
      include: this.defaultInclude,
      orderBy: { submittedAt: 'desc' },
    }) as Promise<FeedbackWithRelations[]>;
  }

  /**
   * Update feedback
   */
  async update(
    id: string,
    data: FeedbackUpdateInput,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<FeedbackWithRelations> {
    return client.activityFeedback.update({
      where: { id },
      data,
      include: this.defaultInclude,
    }) as Promise<FeedbackWithRelations>;
  }

  /**
   * Delete feedback
   */
  async delete(id: string, client: Prisma.TransactionClient = this.prisma): Promise<void> {
    await client.activityFeedback.delete({ where: { id } });
  }

  /**
   * Get average rating for an activity
   */
  async getAverageRating(
    activityId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<number | null> {
    const result = await client.activityFeedback.aggregate({
      where: { activityId, rating: { not: null } },
      _avg: { rating: true },
    });

    return result._avg.rating;
  }

  /**
   * Get feedback statistics for an activity
   */
  async getFeedbackStats(
    activityId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<{
    totalFeedback: number;
    avgRating: number | null;
    ratingDistribution: Record<number, number>;
  }> {
    const [totalFeedback, avgResult, feedbackList] = await Promise.all([
      client.activityFeedback.count({ where: { activityId } }),
      client.activityFeedback.aggregate({
        where: { activityId, rating: { not: null } },
        _avg: { rating: true },
      }),
      client.activityFeedback.findMany({
        where: { activityId, rating: { not: null } },
        select: { rating: true },
      }),
    ]);

    // Calculate rating distribution
    const ratingDistribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const fb of feedbackList) {
      if (fb.rating !== null && fb.rating >= 1 && fb.rating <= 5) {
        ratingDistribution[fb.rating]++;
      }
    }

    return {
      totalFeedback,
      avgRating: avgResult._avg.rating,
      ratingDistribution,
    };
  }

  /**
   * Count feedback for an activity
   */
  async countByActivity(
    activityId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<number> {
    return client.activityFeedback.count({ where: { activityId } });
  }
}
