import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import {
  ActivityRepository,
  ActivityAttendanceRepository,
  ActivityFeedbackRepository,
} from '../repositories';
import { ActivityStatsEntity } from '../entities';

@Injectable()
export class ActivityStatisticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
    private readonly activityRepository: ActivityRepository,
    private readonly attendanceRepository: ActivityAttendanceRepository,
    private readonly feedbackRepository: ActivityFeedbackRepository,
  ) {
    this.logger.setContext(ActivityStatisticsService.name);
  }

  /**
   * Get overall activity statistics for a school
   */
  async getActivityStats(schoolId: string): Promise<ActivityStatsEntity> {
    this.logger.log('Fetching activity statistics', 'getActivityStats');

    const [
      totalActivities,
      activeActivities,
      totalRegistrations,
      avgParticipants,
      categoryCounts,
      avgRating,
    ] = await Promise.all([
      // Total activities
      this.prisma.activities.count({ where: { schoolId } }),

      // Active activities
      this.prisma.activities.count({
        where: { schoolId, status: 'Active' },
      }),

      // Total registrations
      this.prisma.activityRegistrations.count({
        where: { schoolId, status: 'registered' },
      }),

      // Average participants per activity
      this.prisma.activities.aggregate({
        where: { schoolId },
        _avg: { currentParticipants: true },
      }),

      // Popular categories
      this.prisma.activities.groupBy({
        by: ['category'],
        where: { schoolId, category: { not: null } },
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 5,
      }),

      // Average rating
      this.prisma.activityFeedback.aggregate({
        where: { schoolId },
        _avg: { rating: true },
      }),
    ]);

    const entity = new ActivityStatsEntity();
    entity.totalActivities = totalActivities;
    entity.activeActivities = activeActivities;
    entity.totalRegistrations = totalRegistrations;
    entity.averageParticipantsPerActivity =
      Math.round((avgParticipants._avg.currentParticipants || 0) * 100) / 100;
    entity.popularCategories = categoryCounts.map((c) => ({
      category: c.category || 'Unknown',
      count: c._count.id,
    }));
    entity.averageRating = avgRating._avg.rating
      ? Math.round(avgRating._avg.rating * 100) / 100
      : 0;

    return entity;
  }

  /**
   * Get detailed statistics for a single activity
   */
  async getSingleActivityStats(
    activityId: string,
    schoolId: string,
  ): Promise<{
    totalRegistrations: number;
    activeRegistrations: number;
    cancelledRegistrations: number;
    totalSessions: number;
    attendanceStats: {
      present: number;
      absent: number;
      late: number;
      excused: number;
    };
    averageAttendance: number;
    feedbackStats: {
      totalFeedback: number;
      averageRating: number | null;
      ratingDistribution: Record<number, number>;
    };
  }> {
    this.logger.log(`Fetching stats for activity: ${activityId}`, 'getSingleActivityStats');

    const [
      totalRegistrations,
      activeRegistrations,
      cancelledRegistrations,
      attendanceStats,
      feedbackStats,
    ] = await Promise.all([
      // Total registrations
      this.prisma.activityRegistrations.count({
        where: { activityId },
      }),

      // Active registrations
      this.prisma.activityRegistrations.count({
        where: { activityId, status: 'registered' },
      }),

      // Cancelled registrations
      this.prisma.activityRegistrations.count({
        where: { activityId, status: 'cancelled' },
      }),

      // Attendance stats
      this.attendanceRepository.getActivityAttendanceStats(activityId),

      // Feedback stats
      this.feedbackRepository.getFeedbackStats(activityId),
    ]);

    // Get total unique sessions
    const totalSessions = await this.prisma.activityAttendance
      .findMany({
        where: { activityId },
        select: { date: true },
        distinct: ['date'],
      })
      .then((records) => records.length);

    // Calculate average attendance rate
    const averageAttendance =
      totalSessions > 0 && activeRegistrations > 0
        ? (attendanceStats.present / (totalSessions * activeRegistrations)) * 100
        : 0;

    return {
      totalRegistrations,
      activeRegistrations,
      cancelledRegistrations,
      totalSessions,
      attendanceStats: {
        present: attendanceStats.present,
        absent: attendanceStats.absent,
        late: attendanceStats.late,
        excused: attendanceStats.excused,
      },
      averageAttendance: Math.round(averageAttendance * 100) / 100,
      feedbackStats: {
        totalFeedback: feedbackStats.totalFeedback,
        averageRating: feedbackStats.avgRating
          ? Math.round(feedbackStats.avgRating * 100) / 100
          : null,
        ratingDistribution: feedbackStats.ratingDistribution,
      },
    };
  }

  /**
   * Get student activity participation summary
   */
  async getStudentActivitySummary(
    studentId: string,
    schoolId: string,
  ): Promise<{
    totalActivities: number;
    activeActivities: number;
    totalAttendance: number;
    presentCount: number;
    absentCount: number;
    attendanceRate: number;
    averageRating: number | null;
    activities: Array<{
      id: string;
      name: string;
      status: string;
      registeredAt: Date;
    }>;
  }> {
    this.logger.log(
      `Fetching activity summary for student: ${studentId}`,
      'getStudentActivitySummary',
    );

    const [registrations, attendanceStats, feedbackAvg] = await Promise.all([
      // Get registrations with activity data
      this.prisma.activityRegistrations.findMany({
        where: { studentId, schoolId },
        include: {
          activities: {
            select: { id: true, name: true },
          },
        },
        orderBy: { registeredAt: 'desc' },
      }),

      // Attendance stats
      this.prisma.activityAttendance.groupBy({
        by: ['status'],
        where: { studentId, schoolId },
        _count: { id: true },
      }),

      // Average rating given
      this.prisma.activityFeedback.aggregate({
        where: { studentId, schoolId },
        _avg: { rating: true },
      }),
    ]);

    const totalActivities = registrations.length;
    const activeActivities = registrations.filter((r) => r.status === 'registered').length;

    // Calculate attendance
    const presentCount = attendanceStats.find((s) => s.status === 'Present')?._count.id || 0;
    const absentCount = attendanceStats.find((s) => s.status === 'Absent')?._count.id || 0;
    const lateCount = attendanceStats.find((s) => s.status === 'Late')?._count.id || 0;
    const totalAttendance = attendanceStats.reduce((sum, s) => sum + s._count.id, 0);

    const attendanceRate =
      totalAttendance > 0 ? ((presentCount + lateCount) / totalAttendance) * 100 : 0;

    return {
      totalActivities,
      activeActivities,
      totalAttendance,
      presentCount,
      absentCount,
      attendanceRate: Math.round(attendanceRate * 100) / 100,
      averageRating: feedbackAvg._avg.rating
        ? Math.round(feedbackAvg._avg.rating * 100) / 100
        : null,
      activities: registrations.map((r) => ({
        id: r.activities?.id || r.activityId || '',
        name: r.activities?.name || 'Unknown',
        status: r.status || 'registered',
        registeredAt: r.registeredAt || new Date(),
      })),
    };
  }

  /**
   * Get teacher supervision summary
   */
  async getTeacherSupervisionSummary(
    teacherId: string,
    schoolId: string,
  ): Promise<{
    totalActivities: number;
    activeActivities: number;
    totalStudents: number;
    activities: Array<{
      id: string;
      name: string;
      role: string | null;
      currentParticipants: number;
      maxParticipants: number | null;
    }>;
  }> {
    this.logger.log(
      `Fetching supervision summary for teacher: ${teacherId}`,
      'getTeacherSupervisionSummary',
    );

    const supervisions = await this.prisma.activitySupervisors.findMany({
      where: { teacherId, schoolId },
      include: {
        activities: {
          select: {
            id: true,
            name: true,
            status: true,
            currentParticipants: true,
            maxParticipants: true,
          },
        },
      },
    });

    const totalActivities = supervisions.length;
    const activeActivities = supervisions.filter((s) => s.activities?.status === 'Active').length;

    const totalStudents = supervisions.reduce(
      (sum, s) => sum + (s.activities?.currentParticipants || 0),
      0,
    );

    return {
      totalActivities,
      activeActivities,
      totalStudents,
      activities: supervisions.map((s) => ({
        id: s.activities?.id || s.activityId || '',
        name: s.activities?.name || 'Unknown',
        role: s.role,
        currentParticipants: s.activities?.currentParticipants || 0,
        maxParticipants: s.activities?.maxParticipants || null,
      })),
    };
  }
}
