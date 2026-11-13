import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { Prisma, Activities as PrismaActivity } from '@prisma/client';
import { ActivityRepository, ActivityWithRelations } from '../repositories';

@Injectable()
export class ActivityValidationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activityRepository: ActivityRepository,
  ) {}

  /**
   * Validate that activity exists and belongs to school
   */
  async validateActivityExists(
    activityId: string,
    schoolId?: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<{ activity: ActivityWithRelations }> {
    const activity = schoolId
      ? await this.activityRepository.findByIdAndSchool(activityId, schoolId, client)
      : await this.activityRepository.findById(activityId, client);

    if (!activity) {
      throw new NotFoundException('Activity not found');
    }

    return { activity };
  }

  /**
   * Check if activity status is cancelled or completed
   */
  private isInactiveStatus(status: string | null): boolean {
    const inactiveStatuses = ['Cancelled', 'Completed', 'cancelled', 'completed'];
    return status !== null && inactiveStatuses.includes(status);
  }

  /**
   * Validate that a student exists and belongs to school
   */
  async validateStudentExists(
    studentId: string,
    schoolId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<{ studentDbId: string }> {
    // studentId is userId, we need to find the student record
    const student = await client.students.findFirst({
      where: { userId: studentId, schoolId },
    });

    if (!student) {
      throw new BadRequestException('Student not found or does not belong to this school');
    }

    return { studentDbId: student.id };
  }

  /**
   * Validate that a teacher exists and belongs to school
   */
  async validateTeacherExists(
    teacherId: string,
    schoolId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<{ teacherDbId: string }> {
    // teacherId is userId, we need to find the teacher record
    const teacher = await client.teachers.findFirst({
      where: { userId: teacherId, schoolId },
    });

    if (!teacher) {
      throw new BadRequestException('Teacher not found or does not belong to this school');
    }

    return { teacherDbId: teacher.id };
  }

  /**
   * Validate that student is not already registered
   */
  async validateStudentNotRegistered(
    activityId: string,
    studentId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<void> {
    const existingRegistration = await client.activityRegistrations.findFirst({
      where: { activityId, studentId },
    });

    if (existingRegistration) {
      throw new ConflictException('Student is already registered for this activity');
    }
  }

  /**
   * Validate that student is registered for activity
   */
  async validateStudentIsRegistered(
    activityId: string,
    studentId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<{ registrationId: string }> {
    const registration = await client.activityRegistrations.findFirst({
      where: { activityId, studentId, status: 'registered' },
    });

    if (!registration) {
      throw new BadRequestException('Student is not registered for this activity');
    }

    return { registrationId: registration.id };
  }

  /**
   * Validate that teacher is not already a supervisor
   */
  async validateTeacherNotSupervisor(
    activityId: string,
    teacherId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<void> {
    const existingSupervisor = await client.activitySupervisors.findFirst({
      where: { activityId, teacherId },
    });

    if (existingSupervisor) {
      throw new ConflictException('Teacher is already a supervisor for this activity');
    }
  }

  /**
   * Validate that supervisor assignment exists
   */
  async validateSupervisorExists(
    activityId: string,
    teacherId: string,
    schoolId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<{ supervisorId: string }> {
    const supervisor = await client.activitySupervisors.findFirst({
      where: { activityId, teacherId, schoolId },
    });

    if (!supervisor) {
      throw new NotFoundException('Supervisor not found');
    }

    return { supervisorId: supervisor.id };
  }

  /**
   * Validate activity has capacity
   */
  async validateActivityHasCapacity(
    activity: PrismaActivity | ActivityWithRelations,
  ): Promise<void> {
    if (
      activity.maxParticipants !== null &&
      activity.currentParticipants !== null &&
      activity.currentParticipants >= activity.maxParticipants
    ) {
      throw new BadRequestException('Activity is at maximum capacity');
    }
  }

  /**
   * Validate activity status allows registration
   */
  validateActivityAcceptsRegistrations(activity: PrismaActivity | ActivityWithRelations): void {
    if (this.isInactiveStatus(activity.status)) {
      throw new BadRequestException(`Cannot register for activity with status: ${activity.status}`);
    }
  }

  /**
   * Validate registration exists
   */
  async validateRegistrationExists(
    activityId: string,
    studentId: string,
    schoolId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<{ registrationId: string }> {
    const registration = await client.activityRegistrations.findFirst({
      where: { activityId, studentId, schoolId },
    });

    if (!registration) {
      throw new NotFoundException('Registration not found');
    }

    return { registrationId: registration.id };
  }

  /**
   * Validate activity can be deleted (no active registrations)
   */
  async validateActivityCanBeDeleted(
    activityId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<void> {
    const activeRegistrations = await client.activityRegistrations.count({
      where: { activityId, status: 'registered' },
    });

    if (activeRegistrations > 0) {
      throw new BadRequestException(
        `Cannot delete activity with ${activeRegistrations} active registration(s). Cancel registrations first.`,
      );
    }
  }

  /**
   * Validate date range
   */
  validateDateRange(startDate?: Date | string | null, endDate?: Date | string | null): void {
    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      if (end < start) {
        throw new BadRequestException('End date cannot be before start date');
      }
    }
  }

  /**
   * Validate rating value
   */
  validateRating(rating?: number | null): void {
    if (rating !== undefined && rating !== null) {
      if (rating < 1 || rating > 5) {
        throw new BadRequestException('Rating must be between 1 and 5');
      }
    }
  }

  /**
   * Validate max participants
   */
  validateMaxParticipants(maxParticipants?: number | null): void {
    if (maxParticipants !== undefined && maxParticipants !== null) {
      if (maxParticipants < 1) {
        throw new BadRequestException('Max participants must be at least 1');
      }
    }
  }
}
