import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { ActivityRepository, ActivityWithRelations } from '../repositories';
import { ActivityValidationService } from './activity-validation.service';
import { CreateActivityDto, UpdateActivityDto } from '../dto';
import { ActivityEntity } from '../entities';
import { ActivityStatus } from '../../../../shared/constants/activity.enums';
import { CountersService } from '../../../platform/counters/counters.service';

@Injectable()
export class ActivityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
    private readonly activityRepository: ActivityRepository,
    private readonly validationService: ActivityValidationService,
    private readonly countersService: CountersService,
  ) {
    this.logger.setContext(ActivityService.name);
  }

  /**
   * Create a new activity
   */
  async create(createDto: CreateActivityDto, schoolId: string): Promise<ActivityEntity> {
    this.logger.log(`Creating activity: ${createDto.name}`, 'create');

    // Validate date range
    this.validationService.validateDateRange(createDto.startDate, createDto.endDate);

    // Validate max participants
    this.validationService.validateMaxParticipants(createDto.maxParticipants);

    // Create activity with transaction
    const activity = await this.prisma.$transaction(async (tx) => {
      const createdActivity = await this.activityRepository.create(
        {
          schoolId,
          name: createDto.name,
          nameAr: createDto.nameAr,
          description: createDto.description,
          category: createDto.category,
          location: createDto.location,
          startDate: createDto.startDate ? new Date(createDto.startDate) : undefined,
          endDate: createDto.endDate ? new Date(createDto.endDate) : undefined,
          maxParticipants: createDto.maxParticipants,
          status: createDto.status || 'active',
        },
        tx,
      );

      await this.countersService.incrementCounters(
        schoolId,
        'activities',
        {
          total: 1,
          [String(createdActivity.status).toLowerCase()]: 1,
        },
        'list',
        tx as any,
      );

      return createdActivity;
    });

    this.logger.log(`Activity created successfully: ${activity.id}`, 'create');

    return this.mapToEntity(activity);
  }

  /**
   * Update an activity
   */
  async update(
    activityId: string,
    updateDto: UpdateActivityDto,
    schoolId: string,
  ): Promise<ActivityEntity> {
    this.logger.log(`Updating activity: ${activityId}`, 'update');

    // Validate activity exists
    const { activity: existingActivity } = await this.validationService.validateActivityExists(
      activityId,
      schoolId,
    );

    // Validate date range if both provided
    const newStartDate = updateDto.startDate
      ? new Date(updateDto.startDate)
      : existingActivity.startDate;
    const newEndDate = updateDto.endDate ? new Date(updateDto.endDate) : existingActivity.endDate;
    this.validationService.validateDateRange(newStartDate, newEndDate);

    // Validate max participants
    if (updateDto.maxParticipants !== undefined) {
      this.validationService.validateMaxParticipants(updateDto.maxParticipants);
    }

    // Update with transaction
    const activity = await this.prisma.$transaction(async (tx) => {
      const updatedActivity = await this.activityRepository.update(
        activityId,
        {
          name: updateDto.name,
          nameAr: updateDto.nameAr,
          description: updateDto.description,
          category: updateDto.category,
          location: updateDto.location,
          startDate: updateDto.startDate ? new Date(updateDto.startDate) : undefined,
          endDate: updateDto.endDate ? new Date(updateDto.endDate) : undefined,
          maxParticipants: updateDto.maxParticipants,
          status: updateDto.status,
        },
        tx,
      );

      if (
        updateDto.status &&
        String(updateDto.status).toLowerCase() !== String(existingActivity.status).toLowerCase()
      ) {
        await this.countersService.transitionStatus(
          schoolId,
          'activities',
          String(existingActivity.status),
          String(updateDto.status),
          'list',
          tx as any,
        );
      }

      return updatedActivity;
    });

    this.logger.log(`Activity updated successfully: ${activityId}`, 'update');

    return this.mapToEntity(activity);
  }

  /**
   * Delete an activity
   */
  async remove(activityId: string, schoolId: string): Promise<{ message: string }> {
    this.logger.log(`Deleting activity: ${activityId}`, 'remove');

    // Validate activity exists
    const { activity: existingActivity } = await this.validationService.validateActivityExists(
      activityId,
      schoolId,
    );

    // Validate activity can be deleted (no active registrations)
    await this.validationService.validateActivityCanBeDeleted(activityId);

    // Delete with transaction
    await this.prisma.$transaction(async (tx) => {
      await this.activityRepository.delete(activityId, tx);
      await this.countersService.incrementCounters(
        schoolId,
        'activities',
        {
          total: -1,
          [String(existingActivity.status).toLowerCase()]: -1,
        },
        'list',
        tx as any,
      );
    });

    this.logger.log(`Activity deleted successfully: ${activityId}`, 'remove');

    return { message: 'Activity deleted successfully' };
  }

  /**
   * Map database result to entity
   */
  private mapToEntity(activity: ActivityWithRelations): ActivityEntity {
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

    // Map supervisors if included
    if (activity.activitySupervisors) {
      entity.supervisors = activity.activitySupervisors.map((sup) => ({
        id: sup.id,
        teacherId: sup.teacherId || '',
        role: sup.role || undefined,
        teacher: sup.users
          ? {
              id: sup.users.id,
              fullName: sup.users.fullName,
              nameAr: sup.users.nameAr || undefined,
            }
          : undefined,
      }));
    }

    // Map registrations if included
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

    return entity;
  }
}
