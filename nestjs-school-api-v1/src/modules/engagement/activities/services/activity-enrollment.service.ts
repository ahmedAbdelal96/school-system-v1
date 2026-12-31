import { BadRequestException, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import {
  ActivityRepository,
  ActivityRegistrationRepository,
  RegistrationWithRelations,
  ActivitySupervisorRepository,
  SupervisorWithRelations,
  ActivityAttendanceRepository,
  AttendanceWithRelations,
  ActivityFeedbackRepository,
  FeedbackWithRelations,
} from '../repositories';
import { ActivityValidationService } from './activity-validation.service';
import { FeesFinanceService } from '../../../operations/fees-finance/fees-finance.service';
import {
  CreateActivityRegistrationDto,
  CreateActivitySupervisorDto,
  CreateActivitySessionAttendanceDto,
  CreateActivityFeedbackDto,
} from '../dto';
import {
  ActivityRegistrationEntity,
  ActivitySupervisorEntity,
  ActivitySessionAttendanceEntity,
  ActivityFeedbackEntity,
} from '../entities';

@Injectable()
export class ActivityEnrollmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
    private readonly activityRepository: ActivityRepository,
    private readonly registrationRepository: ActivityRegistrationRepository,
    private readonly supervisorRepository: ActivitySupervisorRepository,
    private readonly attendanceRepository: ActivityAttendanceRepository,
    private readonly feedbackRepository: ActivityFeedbackRepository,
    private readonly validationService: ActivityValidationService,
    @Optional() private readonly feesFinance?: FeesFinanceService,
  ) {
    this.logger.setContext(ActivityEnrollmentService.name);
  }

  // ===============================
  // STUDENT REGISTRATION
  // ===============================

  /**
   * Register student for activity
   */
  async registerStudent(
    activityId: string,
    registrationDto: CreateActivityRegistrationDto,
    schoolId: string,
  ): Promise<ActivityRegistrationEntity> {
    this.logger.log(
      `Registering student ${registrationDto.studentId} for activity: ${activityId}`,
      'registerStudent',
    );

    // Validate activity exists
    const { activity } = await this.validationService.validateActivityExists(activityId, schoolId);

    // Validate activity accepts registrations
    this.validationService.validateActivityAcceptsRegistrations(activity);

    // Validate activity has capacity
    await this.validationService.validateActivityHasCapacity(activity);

    // Validate student exists
    await this.validationService.validateStudentExists(registrationDto.studentId, schoolId);

    // Validate student not already registered
    await this.validationService.validateStudentNotRegistered(
      activityId,
      registrationDto.studentId,
    );

    // Create registration with transaction; a paid activity issues its
    // journal-backed fee invoice in the same transaction.
    const registration = await this.prisma.$transaction(async (tx) => {
      const activityRow = await tx.activities.findFirst({
        where: { id: activityId, schoolId },
      });
      let feeInvoiceId: string | null = null;
      if (activityRow && Number(activityRow.feeAmount) > 0) {
        if (!this.feesFinance) {
          throw new BadRequestException('خدمة المالية غير متاحة لإصدار فاتورة النشاط');
        }
        if (!activityRow.requiresParentConsent) {
          feeInvoiceId = await this.feesFinance.ensureActivityFeeInvoice(
            tx,
            schoolId,
            activityRow,
            registrationDto.studentId,
          );
        }
      }
      const reg = await this.registrationRepository.create(
        {
          activityId,
          schoolId,
          studentId: registrationDto.studentId,
          status: 'registered',
          consentStatus: activityRow?.requiresParentConsent ? 'pending' : 'not_required',
          feeInvoiceId,
        } as any,
        tx,
      );

      // Increment participants count
      await this.activityRepository.incrementParticipants(activityId, tx);

      return reg;
    });

    this.logger.log(
      `Student registered successfully for activity: ${activityId}`,
      'registerStudent',
    );

    return this.mapRegistrationToEntity(registration);
  }

  /**
   * Unregister student from activity
   */
  async unregisterStudent(
    activityId: string,
    studentId: string,
    schoolId: string,
  ): Promise<{ message: string }> {
    this.logger.log(
      `Unregistering student ${studentId} from activity: ${activityId}`,
      'unregisterStudent',
    );

    // Validate registration exists
    const { registrationId } = await this.validationService.validateRegistrationExists(
      activityId,
      studentId,
      schoolId,
    );

    // Cancel: void the fee invoice (paid amount becomes student credit)
    let studentCredit: any = null;
    await this.prisma.$transaction(async (tx) => {
      const reg = await tx.activityRegistrations.findFirst({
        where: { id: registrationId, schoolId },
      });
      if (reg?.feeInvoiceId) {
        if (!this.feesFinance) {
          throw new BadRequestException('خدمة المالية غير متاحة لإلغاء فاتورة النشاط');
        }
        const result = await this.feesFinance.voidInvoiceWithStudentCredit(tx, {
          invoiceId: reg.feeInvoiceId,
          schoolId,
          reason: 'إلغاء تسجيل الطالب في النشاط فأُلغيت فاتورة الرسوم',
          sourceType: 'ACTIVITY_CANCELLATION',
        });
        studentCredit = result.studentCredit
          ? {
              studentCreditId: result.studentCredit.id,
              studentCreditAmount: Number(result.studentCredit.amount),
            }
          : null;
        await tx.activityRegistrations.update({
          where: { id: registrationId },
          data: { feeInvoiceId: null },
        });
      }
      await this.registrationRepository.updateStatus(registrationId, 'cancelled', tx);

      // Decrement participants count
      await this.activityRepository.decrementParticipants(activityId, tx);
    });

    this.logger.log(
      `Student unregistered successfully from activity: ${activityId}`,
      'unregisterStudent',
    );

    return { message: 'Student unregistered successfully', studentCredit } as any;
  }

  // ===============================
  // SUPERVISOR MANAGEMENT
  // ===============================

  /**
   * Add supervisor to activity
   */
  async addSupervisor(
    activityId: string,
    supervisorDto: CreateActivitySupervisorDto,
    schoolId: string,
  ): Promise<ActivitySupervisorEntity> {
    this.logger.log(`Adding supervisor to activity: ${activityId}`, 'addSupervisor');

    // Validate activity exists
    await this.validationService.validateActivityExists(activityId, schoolId);

    // Validate teacher exists
    await this.validationService.validateTeacherExists(supervisorDto.teacherId, schoolId);

    // Validate teacher not already supervisor
    await this.validationService.validateTeacherNotSupervisor(activityId, supervisorDto.teacherId);

    // Create supervisor with transaction
    const supervisor = await this.prisma.$transaction(async (tx) => {
      return this.supervisorRepository.create(
        {
          activityId,
          schoolId,
          teacherId: supervisorDto.teacherId,
          role: supervisorDto.role,
        },
        tx,
      );
    });

    this.logger.log(`Supervisor added successfully to activity: ${activityId}`, 'addSupervisor');

    return this.mapSupervisorToEntity(supervisor);
  }

  /**
   * Remove supervisor from activity
   */
  async removeSupervisor(
    activityId: string,
    teacherId: string,
    schoolId: string,
  ): Promise<{ message: string }> {
    this.logger.log(`Removing supervisor from activity: ${activityId}`, 'removeSupervisor');

    // Validate supervisor exists
    const { supervisorId } = await this.validationService.validateSupervisorExists(
      activityId,
      teacherId,
      schoolId,
    );

    // Delete supervisor with transaction
    await this.prisma.$transaction(async (tx) => {
      await this.supervisorRepository.delete(supervisorId, tx);
    });

    this.logger.log(
      `Supervisor removed successfully from activity: ${activityId}`,
      'removeSupervisor',
    );

    return { message: 'Supervisor removed successfully' };
  }

  // ===============================
  // ATTENDANCE MANAGEMENT
  // ===============================

  /**
   * Mark attendance for student in activity
   */
  async markAttendance(
    activityId: string,
    attendanceDto: CreateActivitySessionAttendanceDto,
    schoolId: string,
  ): Promise<ActivitySessionAttendanceEntity> {
    this.logger.log(
      `Marking attendance for student ${attendanceDto.studentId} in activity: ${activityId}`,
      'markAttendance',
    );

    // Validate activity exists
    await this.validationService.validateActivityExists(activityId, schoolId);

    // Validate student is registered
    await this.validationService.validateStudentIsRegistered(activityId, attendanceDto.studentId);

    const attendanceDate = new Date(attendanceDto.date);

    // Upsert attendance with transaction
    const attendance = await this.prisma.$transaction(async (tx) => {
      return this.attendanceRepository.upsert(
        activityId,
        attendanceDto.studentId,
        attendanceDate,
        // Create data
        {
          activityId,
          schoolId,
          studentId: attendanceDto.studentId,
          date: attendanceDate,
          status: attendanceDto.status,
        },
        // Update data
        {
          status: attendanceDto.status,
        },
        tx,
      );
    });

    this.logger.log(`Attendance marked successfully for activity: ${activityId}`, 'markAttendance');

    return this.mapAttendanceToEntity(attendance);
  }

  // ===============================
  // FEEDBACK MANAGEMENT
  // ===============================

  /**
   * Submit feedback for activity
   */
  async submitFeedback(
    activityId: string,
    feedbackDto: CreateActivityFeedbackDto,
    schoolId: string,
    submittedBy: string,
  ): Promise<ActivityFeedbackEntity> {
    this.logger.log(`Submitting feedback for activity: ${activityId}`, 'submitFeedback');

    // Validate activity exists
    await this.validationService.validateActivityExists(activityId, schoolId);

    // Validate student is registered
    await this.validationService.validateStudentIsRegistered(activityId, feedbackDto.studentId);

    // Validate rating
    this.validationService.validateRating(feedbackDto.rating);

    // Create feedback with transaction
    const feedback = await this.prisma.$transaction(async (tx) => {
      return this.feedbackRepository.create(
        {
          activityId,
          schoolId,
          studentId: feedbackDto.studentId,
          submittedBy,
          feedback: feedbackDto.feedback || '',
          rating: feedbackDto.rating,
        },
        tx,
      );
    });

    this.logger.log(
      `Feedback submitted successfully for activity: ${activityId}`,
      'submitFeedback',
    );

    return this.mapFeedbackToEntity(feedback);
  }

  // ===============================
  // MAPPERS
  // ===============================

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
   * Map supervisor to entity
   */
  private mapSupervisorToEntity(sup: SupervisorWithRelations): ActivitySupervisorEntity {
    const entity = new ActivitySupervisorEntity();

    entity.id = sup.id;
    entity.activityId = sup.activityId || '';
    entity.schoolId = sup.schoolId || '';
    entity.teacherId = sup.teacherId || '';
    entity.role = sup.role || undefined;
    entity.createdAt = sup.createdAt || new Date();

    if (sup.users) {
      entity.teacher = {
        id: sup.users.id,
        fullName: sup.users.fullName,
        nameAr: sup.users.nameAr || undefined,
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
    entity.status = att.status || ''; // Ensure status is not null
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
