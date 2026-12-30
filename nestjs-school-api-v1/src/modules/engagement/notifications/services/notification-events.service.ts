import { Injectable } from '@nestjs/common';
import { AppLoggerService } from '../../../../logger/logger.service';

// Import all handlers
import {
  GradeNotificationHandler,
  HomeworkNotificationHandler,
  AttendanceNotificationHandler,
  ActivityAttendanceNotificationHandler,
  ExamNotificationHandler,
  TransportNotificationHandler,
  AnnouncementNotificationHandler,
  PaymentNotificationHandler,
  MessageNotificationHandler,
} from '../events/handlers';

// Import all event param interfaces
import {
  GradeCreatedParams,
  GradeApprovedParams,
  GradePublishedParams,
  HomeworkAssignedParams,
  HomeworkGradedParams,
  HomeworkDeadlineParams,
  StudentAbsentParams,
  StudentLateParams,
  StudentCheckedInParams,
  StudentCheckedOutParams,
  ActivityAttendanceParams,
  ExamScheduledParams,
  ExamResultsParams,
  BusArrivingParams,
  StudentBoardedBusParams,
  AnnouncementPostedParams,
  EventCreatedParams,
  PaymentDueParams,
  PaymentReceivedParams,
  MessageReceivedParams,
} from '../events/interfaces';

/**
 * ============================================================================
 * NOTIFICATION EVENTS SERVICE (FACADE)
 * ============================================================================
 *
 * **Purpose**: Facade service that provides a unified API for triggering
 * notifications from other modules. Delegates to specialized handlers.
 *
 * **Architecture**:
 * - Facade Pattern: Single entry point for all notification events
 * - Delegation: Routes to domain-specific handlers
 * - Loose Coupling: Modules only depend on this facade
 *
 * **Benefits**:
 * ✅ Single point of integration for all modules
 * ✅ Domain-specific logic is encapsulated in handlers
 * ✅ Easy to add new notification types
 * ✅ Maintainable and scalable architecture
 * ✅ Testable (each handler can be tested independently)
 *
 * **Usage**:
 * ```typescript
 * // In your module
 * import { NotificationsModule } from '../notifications/notifications.module';
 *
 * @Module({
 *   imports: [NotificationsModule],
 * })
 * export class YourModule {}
 *
 * // In your service
 * constructor(private readonly notificationEvents: NotificationEventsService) {}
 *
 * // Trigger notification
 * await this.notificationEvents.onGradeCreated({...});
 * ```
 * ============================================================================
 */

@Injectable()
export class NotificationEventsService {
  constructor(
    private readonly gradeHandler: GradeNotificationHandler,
    private readonly homeworkHandler: HomeworkNotificationHandler,
    private readonly attendanceHandler: AttendanceNotificationHandler,
    private readonly activityAttendanceHandler: ActivityAttendanceNotificationHandler,
    private readonly examHandler: ExamNotificationHandler,
    private readonly transportHandler: TransportNotificationHandler,
    private readonly announcementHandler: AnnouncementNotificationHandler,
    private readonly paymentHandler: PaymentNotificationHandler,
    private readonly messageHandler: MessageNotificationHandler,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(NotificationEventsService.name);
  }

  // ===========================================================================
  // GRADE EVENTS
  // ===========================================================================

  /**
   * Notify when a new grade is created
   * Recipients: Student + Parents
   */
  async onGradeCreated(params: GradeCreatedParams): Promise<void> {
    return this.gradeHandler.onGradeCreated(params);
  }

  /**
   * Notify when a grade is approved
   * Recipients: Student + Parents
   */
  async onGradeApproved(params: GradeApprovedParams): Promise<void> {
    return this.gradeHandler.onGradeApproved(params);
  }

  /**
   * Notify when a grade is published (the only family-facing grade event)
   * Recipients: Student + Parents
   */
  async onGradePublished(params: GradePublishedParams): Promise<void> {
    return this.gradeHandler.onGradePublished(params);
  }

  // ===========================================================================
  // HOMEWORK EVENTS
  // ===========================================================================

  /**
   * Notify when homework is assigned
   * Recipients: All students in class + Their parents
   */
  async onHomeworkAssigned(params: HomeworkAssignedParams): Promise<void> {
    return this.homeworkHandler.onHomeworkAssigned(params);
  }

  /**
   * Notify when homework is graded
   * Recipients: Student + Parents
   */
  async onHomeworkGraded(params: HomeworkGradedParams): Promise<void> {
    return this.homeworkHandler.onHomeworkGraded(params);
  }

  /**
   * Notify when homework deadline is approaching
   * Recipients: Students who haven't submitted + Parents
   */
  async onHomeworkDeadlineApproaching(params: HomeworkDeadlineParams): Promise<void> {
    return this.homeworkHandler.onHomeworkDeadlineApproaching(params);
  }

  // ===========================================================================
  // ATTENDANCE EVENTS
  // ===========================================================================

  /**
   * Notify when student is marked absent
   * Recipients: Parents (high priority)
   */
  async onStudentAbsent(params: StudentAbsentParams): Promise<void> {
    return this.attendanceHandler.onStudentAbsent(params);
  }

  /**
   * Notify when student is marked late
   * Recipients: Parents
   */
  async onStudentLate(params: StudentLateParams): Promise<void> {
    return this.attendanceHandler.onStudentLate(params);
  }

  /**
   * Notify when student checks in (arrives at school/location)
   * Recipients: Parents
   */
  async onStudentCheckedIn(params: StudentCheckedInParams): Promise<void> {
    return this.attendanceHandler.onStudentCheckedIn(params);
  }

  /**
   * Notify when student checks out (leaves school/location)
   * Recipients: Parents
   */
  async onStudentCheckedOut(params: StudentCheckedOutParams): Promise<void> {
    return this.attendanceHandler.onStudentCheckedOut(params);
  }

  // ===========================================================================
  // ACTIVITY ATTENDANCE EVENTS
  // ===========================================================================

  /**
   * Notify when student's activity attendance is recorded
   * Recipients: Parents
   */
  async onActivityAttendance(params: ActivityAttendanceParams): Promise<void> {
    return this.activityAttendanceHandler.onActivityAttendance(params);
  }

  // ===========================================================================
  // EXAM EVENTS
  // ===========================================================================

  /**
   * Notify when an exam is scheduled
   * Recipients: All students in class + Parents
   */
  async onExamScheduled(params: ExamScheduledParams): Promise<void> {
    return this.examHandler.onExamScheduled(params);
  }

  /**
   * Notify when exam results are published
   * Recipients: Student + Parents
   */
  async onExamResultsPublished(params: ExamResultsParams): Promise<void> {
    return this.examHandler.onExamResultsPublished(params);
  }

  // ===========================================================================
  // TRANSPORT EVENTS
  // ===========================================================================

  /**
   * Notify when bus is arriving at a stop
   * Recipients: Parents of students on the route
   */
  async onBusArriving(params: BusArrivingParams): Promise<void> {
    return this.transportHandler.onBusArriving(params);
  }

  /**
   * Notify when student boards or exits the bus
   * Recipients: Parents
   */
  async onStudentBoardedBus(params: StudentBoardedBusParams): Promise<void> {
    return this.transportHandler.onStudentBoardedBus(params);
  }

  // ===========================================================================
  // ANNOUNCEMENT & EVENT NOTIFICATIONS
  // ===========================================================================

  /**
   * Notify when a new announcement is posted
   * Recipients: Target audience based on params
   */
  async onAnnouncementPosted(params: AnnouncementPostedParams): Promise<void> {
    return this.announcementHandler.onAnnouncementPosted(params);
  }

  /**
   * Notify when a new event is created
   * Recipients: Target audience based on params
   */
  async onEventCreated(params: EventCreatedParams): Promise<void> {
    return this.announcementHandler.onEventCreated(params);
  }

  // ===========================================================================
  // PAYMENT EVENTS
  // ===========================================================================

  /**
   * Notify when payment is due
   * Recipients: Parents
   */
  async onPaymentDue(params: PaymentDueParams): Promise<void> {
    return this.paymentHandler.onPaymentDue(params);
  }

  /**
   * Notify when payment is received
   * Recipients: Parents
   */
  async onPaymentReceived(params: PaymentReceivedParams): Promise<void> {
    return this.paymentHandler.onPaymentReceived(params);
  }

  // ===========================================================================
  // MESSAGE EVENTS
  // ===========================================================================

  /**
   * Notify when a new message is received
   * Recipients: Message recipient
   */
  async onMessageReceived(params: MessageReceivedParams): Promise<void> {
    return this.messageHandler.onMessageReceived(params);
  }
}
