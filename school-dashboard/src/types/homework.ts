/**
 * Homework Module Type Definitions
 * 
 * Comprehensive TypeScript interfaces for the Homework Management system.
 * These types mirror the backend Prisma schema and DTOs to ensure type safety
 * across the entire frontend application.
 * 
 * @module types/homework
 */

/**
 * Main Homework Entity
 * Represents a homework assignment created by a teacher
 */
export interface HomeworkEntity {
  id: string;
  schoolId: string;
  subjectId: string;
  classId: string;
  teacherId: string;
  title: string;
  titleAr?: string;
  description: string;
  attachmentUrl?: string; // Optional file/document attachment from teacher
  dueDate: string; // ISO 8601 date string
  totalMarks?: number; // Optional grading (null for non-graded homework)
  createdAt: string;
  updatedAt: string;

  // Relations (populated by backend when requested)
  subject?: {
    id: string;
    name: string;
    nameAr?: string;
  };
  class?: {
    id: string;
    name: string;
    nameAr?: string;
  };
  teacher?: {
    id: string;
    fullName: string;
  };
  submissions?: HomeworkSubmissionEntity[];
  _count?: {
    submissions: number;
  };
}

/**
 * Homework Submission Entity
 * Represents a student's submission for a homework assignment
 */
export interface HomeworkSubmissionEntity {
  id: string;
  schoolId: string;
  homeworkId: string;
  studentId: string;
  studentName?: string;
  studentNameAr?: string;
  studentCode?: string;
  submissionUrl?: string; // Optional file upload from student
  submittedText?: string; // Optional text answer
  submittedAt: string;
  marksObtained?: number; // Grade given by teacher
  feedback?: string; // Teacher's feedback/comments
  gradedBy?: string; // Teacher who graded
  gradedAt?: string;
  isLate: boolean; // Auto-calculated based on dueDate
  createdAt: string;
  updatedAt: string;

  // Relations
  homework?: HomeworkEntity;
  student?: {
    id: string;
    user?: {
      fullName: string;
      email?: string;
    };
  };
  grader?: {
    id: string;
    fullName: string;
  };
}

/**
 * DTO for creating a new homework assignment
 */
export interface CreateHomeworkDto {
  subjectId: string;
  classId: string;
  title: string;
  titleAr?: string;
  description: string;
  attachmentUrl?: string;
  dueDate: string; // ISO 8601 format
  totalMarks?: number;
}

/**
 * DTO for updating an existing homework
 * All fields are optional to support partial updates
 */
export interface UpdateHomeworkDto {
  title?: string;
  titleAr?: string;
  description?: string;
  attachmentUrl?: string;
  dueDate?: string;
  totalMarks?: number;
}

/**
 * DTO for submitting homework (student action)
 * Both fields are optional to support different submission types:
 * - Text only
 * - File only
 * - Both text and file
 * - Neither (just marking as "completed" for tracking)
 */
export interface SubmitHomeworkDto {
  submissionUrl?: string;
  submittedText?: string;
}

/**
 * DTO for grading a submission (teacher action)
 */
export interface GradeSubmissionDto {
  marksObtained: number;
  feedback?: string;
}

/**
 * DTO for bulk grading multiple submissions at once
 */
export interface BulkGradeSubmissionDto {
  submissionId: string;
  marksObtained: number;
  feedback?: string;
}

export interface BulkGradeDto {
  submissions: BulkGradeSubmissionDto[];
}

/**
 * Query parameters for filtering homework list
 */
export interface HomeworkQueryDto {
  page?: number;
  limit?: number;
  classId?: string;
  subjectId?: string;
  teacherId?: string;
  status?: 'active' | 'overdue' | 'completed';
  search?: string; // Search in title/description
  dueDateFrom?: string;
  dueDateTo?: string;
  sortBy?: 'dueDate' | 'createdAt' | 'title' | 'totalMarks';
  sortOrder?: 'asc' | 'desc';
}

/**
 * Teacher-scoped homework query DTO.
 * Mirrors HomeworkQueryDto but omits teacherId so the backend can resolve
 * the current teacher from auth.
 */
export type TeacherHomeworkQueryDto = Omit<HomeworkQueryDto, 'teacherId'>;

/**
 * Query parameters for filtering submissions
 */
export interface SubmissionQueryDto {
  page?: number;
  limit?: number;
  status?: 'all' | 'submitted' | 'graded' | 'ungraded';
  isLate?: boolean;
}

/**
 * Paginated response for homework list
 */
export interface PaginatedHomeworkResponse {
  data: HomeworkEntity[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export type TeacherHomeworkListResponse = PaginatedHomeworkResponse;

/**
 * Paginated response for submissions list
 */
export interface PaginatedSubmissionsResponse {
  data: HomeworkSubmissionEntity[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export type TeacherHomeworkSubmissionsResponse = PaginatedSubmissionsResponse;

/**
 * Statistics entity for homework overview
 */
export interface HomeworkStatsEntity {
  totalHomework: number;
  activeHomework: number; // Not yet due
  overdueHomework: number;
  completedHomework: number;
  totalSubmissions: number;
  gradedSubmissions: number;
  pendingGrading: number;
  ungradedSubmissions?: number;
  averageCompletionRate: number; // Percentage
  averageGrade?: number; // Average marks across all graded submissions
}

export type TeacherHomeworkStatsEntity = HomeworkStatsEntity;

export type TeacherUngradedSubmissionsResponse = HomeworkSubmissionEntity[];

/**
 * Homework status enum for UI display
 * Calculated client-side based on dueDate and submission status
 */
export enum HomeworkStatus {
  UPCOMING = 'upcoming', // Due date is in the future
  OVERDUE = 'overdue', // Due date has passed
  COMPLETED = 'completed', // Student has submitted
  GRADED = 'graded', // Teacher has graded the submission
}

/**
 * Result of bulk grading operation
 */
export interface BulkGradeResult {
  success: number;
  failed: number;
  errors?: Array<{
    submissionId: string;
    error: string;
  }>;
}
