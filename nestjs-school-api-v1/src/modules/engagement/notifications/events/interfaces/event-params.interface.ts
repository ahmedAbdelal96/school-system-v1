/**
 * ============================================================================
 * NOTIFICATION EVENT PARAMETERS
 * ============================================================================
 *
 * Type definitions for all notification event parameters.
 * Each interface represents the data required to trigger a specific notification.
 *
 * Benefits:
 * - Type safety across the entire notification system
 * - Self-documenting API
 * - Easy to extend with new event types
 * ============================================================================
 */

// =============================================================================
// GRADE EVENTS
// =============================================================================

export interface GradeCreatedParams {
  studentId: string;
  studentUserId: string;
  studentName: string;
  subjectName: string;
  gradeType: string;
  score: number;
  maxScore: number;
  gradeLabel?: string;
  gradeId: string;
}

/** Sent only when a grade is published — never on create or approve. */
export type GradePublishedParams = GradeCreatedParams;

export interface GradeApprovedParams {
  studentId: string;
  studentUserId: string;
  studentName: string;
  subjectName: string;
  gradeId: string;
}

// =============================================================================
// HOMEWORK EVENTS
// =============================================================================

export interface HomeworkAssignedParams {
  homeworkId: string;
  title: string;
  subjectName: string;
  className: string;
  classId: string;
  dueDate: Date;
  teacherName: string;
}

export interface HomeworkGradedParams {
  homeworkId: string;
  studentId: string;
  studentUserId: string;
  studentName: string;
  homeworkTitle: string;
  subjectName: string;
  marks: number;
  totalMarks: number;
  submissionId: string;
}

export interface HomeworkDeadlineParams {
  studentId: string;
  studentUserId: string;
  homeworkId: string;
  title: string;
  subjectName: string;
  dueDate: Date;
  hoursRemaining: number;
}

// =============================================================================
// ATTENDANCE EVENTS
// =============================================================================

export interface StudentAbsentParams {
  studentId: string;
  studentUserId: string;
  studentName: string;
  date: Date;
  className: string;
  reason?: string;
  attendanceId: string;
}

export interface StudentLateParams {
  studentId: string;
  studentUserId: string;
  studentName: string;
  date: Date;
  className: string;
  minutesLate?: number;
  attendanceId: string;
}

export interface StudentCheckedInParams {
  studentId: string;
  studentUserId: string;
  studentName: string;
  timestamp: Date;
  locationType: string;
  locationName?: string;
  attendanceId: string;
}

export interface StudentCheckedOutParams {
  studentId: string;
  studentUserId: string;
  studentName: string;
  timestamp: Date;
  locationType: string;
  locationName?: string;
  attendanceId: string;
  duration?: number; // in minutes
}

// =============================================================================
// EXAM EVENTS
// =============================================================================

export interface ExamScheduledParams {
  examId: string;
  subjectName: string;
  classId: string;
  examDate: Date;
  examType: string;
}

export interface ExamResultsParams {
  studentId: string;
  studentUserId: string;
  studentName: string;
  subjectName: string;
  examType: string;
  score: number;
  maxScore: number;
  passed: boolean;
  examId: string;
}

// =============================================================================
// TRANSPORT / BUS EVENTS
// =============================================================================

export interface BusArrivingParams {
  routeId: string;
  busNumber: string;
  stopName: string;
  estimatedArrival: Date;
}

export interface StudentBoardedBusParams {
  studentId: string;
  studentName: string;
  busNumber: string;
  action: 'boarded' | 'exited';
  timestamp: Date;
}

// =============================================================================
// ANNOUNCEMENT & EVENT EVENTS
// =============================================================================

export interface AnnouncementPostedParams {
  announcementId: string;
  title: string;
  schoolId: string;
  targetType: 'school' | 'class' | 'grade' | 'users';
  targetIds?: string[];
  priority: 'normal' | 'important' | 'urgent';
}

export interface EventCreatedParams {
  eventId: string;
  title: string;
  eventDate: Date;
  schoolId: string;
  targetType: 'school' | 'class' | 'grade';
  targetIds?: string[];
}

// =============================================================================
// PAYMENT EVENTS
// =============================================================================

export interface PaymentDueParams {
  studentId: string;
  studentName: string;
  amount: number;
  dueDate: Date;
  description: string;
  paymentId: string;
}

export interface PaymentReceivedParams {
  studentId: string;
  studentName: string;
  amount: number;
  paymentDate: Date;
  description: string;
  receiptNumber?: string;
  paymentId: string;
}

// =============================================================================
// MESSAGE EVENTS
// =============================================================================

export interface MessageReceivedParams {
  recipientUserId: string;
  senderName: string;
  subject: string;
  preview?: string;
  messageId: string;
}

// =============================================================================
// ACTIVITY ATTENDANCE EVENTS
// =============================================================================

export interface ActivityAttendanceParams {
  studentId: string;
  studentUserId: string;
  studentName: string;
  activityId: string;
  activityName: string;
  date: Date;
  status: 'Present' | 'Absent' | 'Late' | 'Excused';
  attendanceId: string;
}
