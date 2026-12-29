import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import {
  ActivityRepository,
  ActivityWithRelations,
  ActivityRegistrationRepository,
  RegistrationWithRelations,
  ActivityAttendanceRepository,
  AttendanceWithRelations,
  ActivityFeedbackRepository,
  FeedbackWithRelations,
} from '../repositories';
import { ActivityValidationService } from './activity-validation.service';
import {
  QueryActivitiesDto,
  QueryActivityRegistrationsDto,
  QueryActivityAttendanceDto,
  QueryActivityFeedbackDto,
} from '../dto';
import {
  ActivityEntity,
  ActivityRegistrationEntity,
  ActivitySessionAttendanceEntity,
  ActivityFeedbackEntity,
  PaginatedActivitiesResponse,
  PaginatedActivityRegistrationsResponse,
  PaginatedActivityAttendanceResponse,
  PaginatedActivityFeedbackResponse,
} from '../entities';
import { ActivityStatus } from '../../../../shared/constants/activity.enums';

@Injectable()
export class ActivityQueryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
    private readonly activityRepository: ActivityRepository,
    private readonly registrationRepository: ActivityRegistrationRepository,
    private readonly attendanceRepository: ActivityAttendanceRepository,
    private readonly feedbackRepository: ActivityFeedbackRepository,
    private readonly validationService: ActivityValidationService,
  ) {
    this.logger.setContext(ActivityQueryService.name);
  }

  /**
   * Find activities with filtering and pagination
   */
  async findActivities(
    query: QueryActivitiesDto,
    schoolId: string,
  ): Promise<PaginatedActivitiesResponse> {
    this.logger.log('Fetching activities', 'findActivities');

    const { data, total } = await this.activityRepository.findMany({
      schoolId,
      search: query.search,
      category: query.category,
      status: query.status,
      location: query.location,
      startDate: query.startDate ? new Date(query.startDate) : undefined,
      endDate: query.endDate ? new Date(query.endDate) : undefined,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
      includeSupervisors: query.includeSupervisors,
      includeRegistrations: query.includeRegistrations,
      page: query.page,
      limit: query.limit,
    });

    const totalPages = Math.ceil(total / (query.limit || 10));

    // Add stats if requested
    let activitiesWithStats = data;
    if (query.includeStats) {
      activitiesWithStats = await Promise.all(
        data.map(async (activity) => {
          const stats = await this.getSingleActivityStats(activity.id);
          return { ...activity, stats } as any;
        }),
      );
    }

    return {
      data: activitiesWithStats.map((activity) => this.mapActivityToEntity(activity)),
      page: query.page || 1,
      limit: query.limit || 10,
      totalPages,
      totalItems: total,
    };
  }

  /**
   * Find activity by ID
   */
  async findActivityById(
    activityId: string,
    schoolId: string,
    includeDetails = false,
  ): Promise<ActivityEntity> {
    this.logger.log(`Fetching activity: ${activityId}`, 'findActivityById');

    const { activity } = await this.validationService.validateActivityExists(activityId, schoolId);

    // Get full activity with relations if details requested
    let fullActivity = activity;
    if (includeDetails) {
      fullActivity = (await this.activityRepository.findByIdAndSchool(
        activityId,
        schoolId,
        this.prisma,
        {
          supervisors: true,
          registrations: true,
        },
      )) as ActivityWithRelations;
    }

    // Add stats if details requested
    let activityWithStats = fullActivity;
    if (includeDetails) {
      const stats = await this.getSingleActivityStats(activityId);
      activityWithStats = { ...fullActivity, stats } as any;
    }

    return this.mapActivityToEntity(activityWithStats);
  }

  /**
   * Get activity registrations
   */
  async getActivityRegistrations(
    query: QueryActivityRegistrationsDto,
    schoolId: string,
    user?: { sub?: string; roles?: string[] },
  ): Promise<PaginatedActivityRegistrationsResponse> {
    this.logger.log('Fetching activity registrations', 'getActivityRegistrations');

    const effectiveStudentId = await this.resolveAccessibleStudentId(
      query.studentId,
      schoolId,
      user,
    );

    const { data, total } = await this.registrationRepository.findMany({
      schoolId,
      activityId: query.activityId,
      studentId: effectiveStudentId,
      status: query.status,
      page: query.page,
      limit: query.limit,
    });

    const totalPages = Math.ceil(total / (query.limit || 10));

    return {
      data: data.map((reg) => this.mapRegistrationToEntity(reg)),
      page: query.page || 1,
      limit: query.limit || 10,
      totalPages,
      totalItems: total,
    };
  }

  /**
   * Get activity attendance records
   */
  async getActivityAttendance(
    query: QueryActivityAttendanceDto,
    schoolId: string,
    user?: { sub?: string; roles?: string[] },
  ): Promise<PaginatedActivityAttendanceResponse> {
    this.logger.log('Fetching activity attendance', 'getActivityAttendance');

    const effectiveStudentId = await this.resolveAccessibleStudentId(
      query.studentId,
      schoolId,
      user,
    );

    const { data, total } = await this.attendanceRepository.findMany({
      schoolId,
      activityId: query.activityId,
      studentId: effectiveStudentId,
      date: query.date ? new Date(query.date) : undefined,
      dateFrom: query.dateFrom ? new Date(query.dateFrom) : undefined,
      dateTo: query.dateTo ? new Date(query.dateTo) : undefined,
      status: query.status,
      page: query.page,
      limit: query.limit,
    });

    const totalPages = Math.ceil(total / (query.limit || 10));

    return {
      data: data.map((att) => this.mapAttendanceToEntity(att)),
      page: query.page || 1,
      limit: query.limit || 10,
      totalPages,
      totalItems: total,
    };
  }

  /**
   * Get activity feedback
   */
  async getActivityFeedback(
    query: QueryActivityFeedbackDto,
    schoolId: string,
  ): Promise<PaginatedActivityFeedbackResponse> {
    this.logger.log('Fetching activity feedback', 'getActivityFeedback');

    const { data, total } = await this.feedbackRepository.findMany({
      schoolId,
      activityId: query.activityId,
      studentId: query.studentId,
      minRating: query.minRating,
      maxRating: query.maxRating,
      page: query.page,
      limit: query.limit,
    });

    const totalPages = Math.ceil(total / (query.limit || 10));

    return {
      data: data.map((fb) => this.mapFeedbackToEntity(fb)),
      page: query.page || 1,
      limit: query.limit || 10,
      totalPages,
      totalItems: total,
    };
  }

  private async resolveAccessibleStudentId(
    requestedStudentId: string | undefined,
    schoolId: string,
    user?: { sub?: string; roles?: string[] },
  ): Promise<string | undefined> {
    if (!requestedStudentId || !user?.sub || !user.roles?.length) {
      return requestedStudentId;
    }

    if (user.roles.includes('Student')) {
      if (requestedStudentId !== user.sub) {
        throw new ForbiddenException('Students can only access their own activity data');
      }

      return requestedStudentId;
    }

    if (user.roles.includes('Parent')) {
      const student = await this.prisma.students.findFirst({
        where: {
          userId: requestedStudentId,
          schoolId,
        },
        select: { id: true },
      });

      if (!student) {
        throw new NotFoundException('Student not found');
      }

      const link = await this.prisma.parentStudents.findFirst({
        where: {
          studentId: student.id,
          parentId: user.sub,
          OR: [{ schoolId }, { schoolId: null }],
        },
        select: { id: true },
      });

      if (!link) {
        throw new ForbiddenException('Parents can only access their linked children');
      }
    }

    return requestedStudentId;
  }

  /**
   * Get single activity stats
   */
  private async getSingleActivityStats(activityId: string): Promise<{
    totalRegistrations: number;
    activeRegistrations: number;
    averageAttendance: number;
    averageRating: number | null;
    totalFeedbacks: number;
  }> {
    const [totalRegistrations, activeRegistrations, attendanceStats, feedbackStats] =
      await Promise.all([
        this.prisma.activityRegistrations.count({
          where: { activityId },
        }),
        this.prisma.activityRegistrations.count({
          where: { activityId, status: 'registered' },
        }),
        this.prisma.activityAttendance.aggregate({
          where: { activityId, status: 'Present' },
          _count: { id: true },
        }),
        this.prisma.activityFeedback.aggregate({
          where: { activityId },
          _avg: { rating: true },
          _count: { id: true },
        }),
      ]);

    // Get total sessions (unique dates)
    const totalSessions = await this.prisma.activityAttendance
      .findMany({
        where: { activityId },
        select: { date: true },
        distinct: ['date'],
      })
      .then((records) => records.length);

    const averageAttendance =
      totalSessions > 0 && activeRegistrations > 0
        ? (attendanceStats._count.id / (totalSessions * activeRegistrations)) * 100
        : 0;

    return {
      totalRegistrations,
      activeRegistrations,
      averageAttendance: Math.round(averageAttendance * 100) / 100,
      averageRating: feedbackStats._avg.rating
        ? Math.round(feedbackStats._avg.rating * 100) / 100
        : null,
      totalFeedbacks: feedbackStats._count.id,
    };
  }

  /**
   * Map activity to entity
   */
  private mapActivityToEntity(activity: ActivityWithRelations & { stats?: any }): ActivityEntity {
    const entity = new ActivityEntity();

    entity.id = activity.id;
    entity.schoolId = activity.schoolId;
    entity.name = activity.name;
    entity.nameAr = activity.nameAr || undefined;
    entity.description = activity.description || undefined;
    entity.category = activity.category || undefined;
    entity.location = activity.location || undefined;
    entity.startDate = activity.startDate || undefined;
    entity.endDate = activity.endDate || undefined;
    entity.maxParticipants = activity.maxParticipants || undefined;
    entity.currentParticipants = activity.currentParticipants || 0;
    entity.status = (activity.status as ActivityStatus) || ActivityStatus.Active;
    entity.createdAt = activity.createdAt;
    entity.updatedAt = activity.updatedAt;

    // Map supervisors
    if (activity.activitySupervisors) {
      entity.supervisors = activity.activitySupervisors.map((sup) => ({
        id: sup.id,
        teacherId: sup.teacherId || '',
        role: sup.role || undefined,
        teacher: sup.users
          ? {
              id: sup.teacherId || '',
              fullName: sup.users.fullName,
              nameAr: sup.users.nameAr || undefined,
            }
          : undefined,
      }));
    }

    // Map registrations
    if (activity.activityRegistrations) {
      entity.registrations = activity.activityRegistrations.map((reg) => ({
        id: reg.id,
        studentId: reg.studentId,
        status: reg.status || 'registered',
        registeredAt: reg.registeredAt,
        student: reg.students?.users
          ? {
              id: reg.students.id,
              studentCode: reg.students.studentCode,
              fullName: reg.students.users.fullName,
              nameAr: reg.students.users.nameAr || undefined,
            }
          : undefined,
      }));
    }

    // Add stats
    if (activity.stats) {
      entity.stats = activity.stats;
    }

    return entity;
  }

  /**
   * Map registration to entity
   */
  private mapRegistrationToEntity(reg: RegistrationWithRelations): ActivityRegistrationEntity {
    const entity = new ActivityRegistrationEntity();

    entity.id = reg.id;
    entity.activityId = reg.activityId || '';
    entity.schoolId = reg.schoolId || '';
    entity.studentId = reg.studentId || '';
    entity.status = reg.status || 'registered';
    entity.registeredAt = reg.registeredAt || new Date();
    entity.createdAt = reg.registeredAt || new Date();

    if (reg.students) {
      entity.student = {
        id: reg.students.id,
        studentCode: reg.students.studentCode,
        fullName: reg.students.users?.fullName || 'Unknown',
        nameAr: reg.students.users?.nameAr || undefined,
        gradeLevel: reg.students.gradeLevels
          ? {
              name: reg.students.gradeLevels.name,
              nameAr: reg.students.gradeLevels.nameAr || undefined,
            }
          : undefined,
        class: reg.students.classes
          ? {
              name: reg.students.classes.name,
              nameAr: reg.students.classes.nameAr || undefined,
            }
          : undefined,
      };
    }

    if (reg.activities) {
      entity.activity = {
        id: reg.activities.id,
        name: reg.activities.name,
        nameAr: reg.activities.nameAr || undefined,
        category: reg.activities.category || undefined,
        location: reg.activities.location || undefined,
      };
    }

    return entity;
  }

  /**
   * Map attendance to entity
   */
  private mapAttendanceToEntity(att: AttendanceWithRelations): ActivitySessionAttendanceEntity {
    const entity = new ActivitySessionAttendanceEntity();

    entity.id = att.id;
    entity.activityId = att.activityId || '';
    entity.schoolId = att.schoolId || '';
    entity.studentId = att.studentId || '';
    entity.date = att.date;
    entity.status = att.status || '';
    entity.createdAt = att.createdAt || new Date();

    if (att.students?.users) {
      entity.student = {
        id: att.students.id,
        fullName: att.students.users.fullName,
        nameAr: att.students.users.nameAr || undefined,
      };
    }

    if (att.activities) {
      entity.activity = {
        id: att.activities.id,
        name: att.activities.name,
        nameAr: att.activities.nameAr || undefined,
      };
    }

    return entity;
  }

  /**
   * Map feedback to entity
   */
  private mapFeedbackToEntity(fb: FeedbackWithRelations): ActivityFeedbackEntity {
    const entity = new ActivityFeedbackEntity();

    entity.id = fb.id;
    entity.activityId = fb.activityId || '';
    entity.schoolId = fb.schoolId || '';
    entity.studentId = fb.studentId || '';
    entity.submittedBy = fb.submittedBy || '';
    entity.rating = fb.rating || undefined;
    entity.feedback = fb.feedback || undefined;
    entity.submittedAt = fb.submittedAt || new Date();
    entity.createdAt = fb.submittedAt || new Date();

    if (fb.students?.users) {
      entity.student = {
        id: fb.students.id,
        fullName: fb.students.users.fullName,
        nameAr: fb.students.users.nameAr || undefined,
      };
    }

    return entity;
  }
}
