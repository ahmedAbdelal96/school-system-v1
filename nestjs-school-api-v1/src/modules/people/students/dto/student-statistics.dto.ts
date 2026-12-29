/**
 * Student Statistics DTOs
 *
 * Data Transfer Objects for student statistics and analytics.
 * Provides comprehensive insights into student performance, attendance, fees, and more.
 *
 * Statistics are computed from:
 * - Attendance records
 * - Grade/exam results
 * - Fee payments
 * - Wallet transactions
 * - Disciplinary records
 * - Activity participation
 *
 * Performance optimization:
 * - Uses database aggregation functions
 * - Cached results for frequently accessed data
 * - Lazy loading for detailed breakdowns
 *
 * @author Senior Backend Developer
 * @module Students
 */

import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsUUID, IsDateString, IsEnum } from 'class-validator';

/**
 * Query parameters for filtering statistics
 */
export class StudentStatisticsQueryDto {
  @ApiProperty({
    description: 'Start date for statistics period',
    example: '2024-01-01',
    required: false,
  })
  @IsOptional()
  @IsDateString({}, { message: 'Start date must be a valid ISO date string' })
  startDate?: string;

  @ApiProperty({
    description: 'End date for statistics period',
    example: '2024-12-31',
    required: false,
  })
  @IsOptional()
  @IsDateString({}, { message: 'End date must be a valid ISO date string' })
  endDate?: string;

  @ApiProperty({
    description: 'Academic year ID to filter statistics',
    example: '123e4567-e89b-12d3-a456-426614174000',
    required: false,
  })
  @IsOptional()
  @IsUUID('4', { message: 'Academic year ID must be a valid UUID' })
  academicYearId?: string;
}

/**
 * Individual student statistics response
 */
export class StudentStatisticsDto {
  @ApiProperty({
    description: 'Student ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  studentId: string;

  @ApiProperty({
    description: 'Student full name',
    example: 'Ahmed Mohamed Ali',
  })
  studentName: string;

  // Attendance Statistics
  @ApiProperty({
    description: 'Attendance statistics',
    example: {
      totalDays: 180,
      presentDays: 165,
      absentDays: 10,
      lateDays: 5,
      excusedAbsences: 3,
      unexcusedAbsences: 7,
      attendancePercentage: 91.67,
    },
  })
  attendance: {
    totalDays: number;
    presentDays: number;
    absentDays: number;
    lateDays: number;
    excusedAbsences: number;
    unexcusedAbsences: number;
    attendancePercentage: number;
  };

  // Academic Performance
  @ApiProperty({
    description: 'Academic performance statistics',
    example: {
      totalExams: 12,
      averageGrade: 87.5,
      highestGrade: 98,
      lowestGrade: 72,
      gradePointAverage: 3.8,
      rank: 5,
      totalStudentsInGrade: 45,
    },
  })
  academic: {
    totalExams: number;
    averageGrade: number | null;
    highestGrade: number | null;
    lowestGrade: number | null;
    gradePointAverage: number | null;
    rank: number | null;
    totalStudentsInGrade: number;
  };

  // Financial Statistics
  @ApiProperty({
    description: 'Financial statistics',
    nullable: true,
    example: {
      totalFees: 15000,
      paidFees: 12000,
      pendingFees: 3000,
      overdueFees: 1000,
      walletBalance: 500,
      totalTransactions: 8,
    },
  })
  financial: {
    totalFees: number;
    paidFees: number;
    pendingFees: number;
    overdueFees: number;
    walletBalance: number;
    totalTransactions: number;
    currency: string;
  } | null;

  // Behavioral Statistics
  @ApiProperty({
    description: 'Note count and confirmed behavioral statistics; null means unavailable',
    example: {
      totalNotes: 3,
      positiveNotes: null,
      negativeNotes: null,
      warnings: null,
      suspensions: null,
      achievements: null,
    },
  })
  behavior: {
    totalNotes: number;
    positiveNotes: number | null;
    negativeNotes: number | null;
    warnings: number | null;
    suspensions: number | null;
    achievements: number | null;
  };

  // Activity Participation
  @ApiProperty({
    description: 'Activity participation statistics',
    example: {
      totalActivities: 8,
      activeEnrollments: 3,
      completedActivities: 5,
      participationRate: 62.5,
    },
  })
  activities: {
    totalActivities: number;
    activeEnrollments: number;
    completedActivities: number;
    participationRate: number;
  };

  // Parent Engagement
  @ApiProperty({
    description: 'Parent links and verified engagement statistics; null means unavailable',
    example: {
      linkedParents: 2,
      parentMeetings: null,
      lastParentContact: null,
    },
  })
  parentEngagement: {
    linkedParents: number;
    parentMeetings: number | null;
    lastParentContact: string | null;
  };
}

/**
 * Dashboard-level statistics for all students
 */
export class DashboardStatisticsDto {
  @ApiProperty({
    description: 'Total students count by status',
    example: {
      total: 1234,
      active: 1100,
      inactive: 50,
      graduated: 80,
      suspended: 4,
      transferred: 0,
    },
  })
  studentCounts: {
    total: number;
    active: number;
    inactive: number;
    graduated: number;
    suspended: number;
    transferred: number;
  };

  @ApiProperty({
    description: 'Students by gender',
    example: {
      male: 650,
      female: 584,
    },
  })
  byGender: {
    male: number;
    female: number;
  } | null;

  @ApiProperty({
    description: 'Students by grade level',
    example: [
      { gradeLevelId: 'uuid', gradeLevelName: 'Grade 1', count: 180 },
      { gradeLevelId: 'uuid', gradeLevelName: 'Grade 2', count: 165 },
    ],
  })
  byGradeLevel: Array<{
    gradeLevelId: string;
    gradeLevelName: string;
    count: number;
  }>;

  @ApiProperty({
    description: 'Overall attendance metrics',
    example: {
      averageAttendanceRate: 92.5,
      totalAbsencesToday: 45,
      totalLateToday: 12,
    },
  })
  attendance: {
    averageAttendanceRate: number;
    totalAbsencesToday: number;
    totalLateToday: number;
  };

  @ApiProperty({
    description: 'Overall academic performance',
    example: {
      averageGrade: 85.3,
      studentsAbove90: 234,
      studentsBelow60: 23,
    },
  })
  academic: {
    averageGrade: number;
    studentsAbove90: number;
    studentsBelow60: number;
  };

  @ApiProperty({
    description: 'Financial overview',
    nullable: true,
    example: {
      totalFeesCollected: 5500000,
      totalFeesPending: 450000,
      totalFeesOverdue: 120000,
      collectionRate: 92.4,
    },
  })
  financial: {
    totalFeesCollected: number;
    totalFeesPending: number;
    totalFeesOverdue: number;
    collectionRate: number | null;
  } | null;

  @ApiProperty({
    description: 'New enrollments this month',
    example: 23,
  })
  newEnrollmentsThisMonth: number;

  @ApiProperty({
    description: 'Students with pending actions',
    example: {
      pendingAdmissions: 12,
      pendingDocuments: 8,
      pendingFees: 34,
    },
  })
  pendingActions: {
    pendingAdmissions: number;
    pendingDocuments: number | null;
    pendingFees: number | null;
  };
}

/**
 * Radar metrics for executive student health evaluation
 */
export class StudentRadarMetricsDto {
  @ApiProperty({ description: 'Academic score, or null when unavailable', nullable: true })
  academicScore: number | null;

  @ApiProperty({ description: 'Attendance score, or null when unavailable', nullable: true })
  attendanceScore: number | null;

  @ApiProperty({ description: 'Financial standing score, or null when unavailable or restricted', nullable: true })
  financialScore: number | null;

  @ApiProperty({ description: 'Verified behavioral score, or null when unavailable', nullable: true })
  behavioralScore: number | null;

  @ApiProperty({ description: 'Verified overall score, or null when unavailable', nullable: true })
  overallHealthScore: number | null;
}

/**
 * Student actionable alert item
 */
export class StudentAlertItemDto {
  @ApiProperty({ description: 'Unique alert identifier', example: 'alert-1' })
  id: string;

  @ApiProperty({
    description: 'Alert category',
    enum: ['FINANCIAL', 'ATTENDANCE', 'MEDICAL', 'BEHAVIORAL', 'ACADEMIC'],
    example: 'FINANCIAL',
  })
  type: 'FINANCIAL' | 'ATTENDANCE' | 'MEDICAL' | 'BEHAVIORAL' | 'ACADEMIC';

  @ApiProperty({
    description: 'Alert severity level',
    enum: ['CRITICAL', 'WARNING', 'INFO'],
    example: 'CRITICAL',
  })
  severity: 'CRITICAL' | 'WARNING' | 'INFO';

  @ApiProperty({ description: 'Alert title in English', example: 'Overdue Tuition Fee' })
  title: string;

  @ApiProperty({ description: 'Alert title in Arabic', example: 'رسوم دراسية مستحقة' })
  titleAr: string;

  @ApiProperty({ description: 'Alert details message in English', example: 'Overdue balance of 2,500 SAR' })
  message: string;

  @ApiProperty({ description: 'Alert details message in Arabic', example: 'رصيد متأخر بقيمة 2,500 ر.س' })
  messageAr: string;

  @ApiProperty({ description: 'Target 360 tab for action', example: 'fees' })
  actionTab: string;

  @ApiProperty({ description: 'Action button label in English', example: 'View Invoices' })
  actionLabel: string;

  @ApiProperty({ description: 'Action button label in Arabic', example: 'عرض الفواتير' })
  actionLabelAr: string;

  @ApiProperty({ description: 'ISO Timestamp of alert detection', example: '2025-01-15T08:00:00Z' })
  createdAt: string;
}

/**
 * Discovered enrolled sibling item
 */
export class StudentSiblingItemDto {
  @ApiProperty({ description: 'Sibling Student UUID', example: '123e4567-e89b-12d3-a456-426614174001' })
  studentId: string;

  @ApiProperty({ description: 'Sibling full name in English', example: 'Sara Mohamed Ali' })
  fullName: string;

  @ApiProperty({ description: 'Sibling full name in Arabic', required: false, example: 'سارة محمد علي' })
  fullNameAr?: string;

  @ApiProperty({ description: 'Avatar URL if available', required: false })
  avatarUrl?: string;

  @ApiProperty({ description: 'Grade level name', required: false, example: 'Grade 3' })
  gradeLevelName?: string;

  @ApiProperty({ description: 'Class section name', required: false, example: 'Section 3-A' })
  className?: string;

  @ApiProperty({ description: 'Enrollment status', example: 'Active' })
  status: string;

  @ApiProperty({ description: 'Family relationship', required: false, example: 'Brother / Sister' })
  relationship?: string;
}

/**
 * Student 360 Intelligence full response DTO
 */
export class StudentIntelligenceResponseDto {
  @ApiProperty({ description: 'Student UUID', example: '123e4567-e89b-12d3-a456-426614174000' })
  studentId: string;

  @ApiProperty({ description: 'Multi-dimensional executive health radar', type: StudentRadarMetricsDto })
  radar: StudentRadarMetricsDto;

  @ApiProperty({ description: 'Actionable risk and administrative alerts', type: [StudentAlertItemDto] })
  alerts: StudentAlertItemDto[];

  @ApiProperty({ description: 'Discovered enrolled siblings within same school', type: [StudentSiblingItemDto] })
  siblings: StudentSiblingItemDto[];

  @ApiProperty({
    description: 'Financial standing summary',
    example: {
      status: 'CLEAR',
      totalFees: 15000,
      paidFees: 15000,
      pendingFees: 0,
      overdueFees: 0,
      walletBalance: 250,
      currency: 'SAR',
      isMasked: false,
    },
  })
  financialHealth: {
    status: 'CLEAR' | 'PENDING' | 'OVERDUE' | 'NO_INVOICES' | null;
    totalFees: number | null;
    paidFees: number | null;
    pendingFees: number | null;
    overdueFees: number | null;
    walletBalance: number | null;
    currency: string;
    isMasked?: boolean;
  };

  @ApiProperty({
    description: 'Calculated truancy and attendance risk tier',
    enum: ['LOW', 'MEDIUM', 'HIGH'],
    example: 'LOW',
  })
  truancyRisk: 'LOW' | 'MEDIUM' | 'HIGH' | null;
}

/**
 * Query DTO for student activity timeline
 */
export class StudentTimelineQueryDto {
  @ApiProperty({
    description: 'Filter events by category',
    required: false,
    enum: ['ALL', 'ACADEMIC', 'ATTENDANCE', 'FINANCE', 'HEALTH', 'BEHAVIOR', 'ADMINISTRATIVE'],
    example: 'ALL',
  })
  @IsOptional()
  category?: string;

  @ApiProperty({ description: 'Max events to return (pagination)', required: false, default: 30 })
  @IsOptional()
  limit?: number;

  @ApiProperty({ description: 'Offset for pagination', required: false, default: 0 })
  @IsOptional()
  offset?: number;

  @ApiProperty({ description: 'Start date filter', required: false, example: '2024-01-01' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiProperty({ description: 'End date filter', required: false, example: '2024-12-31' })
  @IsOptional()
  @IsDateString()
  endDate?: string;
}

/**
 * Single chronological timeline event
 */
export class StudentTimelineItemDto {
  @ApiProperty({ description: 'Unique event ID', example: 'evt-1' })
  id: string;

  @ApiProperty({ description: 'Event timestamp ISO', example: '2025-01-14T10:30:00Z' })
  timestamp: string;

  @ApiProperty({
    description: 'Event category',
    enum: ['ACADEMIC', 'ATTENDANCE', 'FINANCE', 'HEALTH', 'BEHAVIOR', 'ADMINISTRATIVE'],
    example: 'ACADEMIC',
  })
  category: string;

  @ApiProperty({ description: 'Specific event type code', example: 'EXAM_SCORE_POSTED' })
  eventType: string;

  @ApiProperty({ description: 'Event title in English', example: 'Math Midterm Exam Graded' })
  title: string;

  @ApiProperty({ description: 'Event title in Arabic', example: 'تم رصد درجة اختبار منتصف الفصل في الرياضيات' })
  titleAr: string;

  @ApiProperty({ description: 'Detailed event description in English', required: false })
  description?: string;

  @ApiProperty({ description: 'Detailed event description in Arabic', required: false })
  descriptionAr?: string;

  @ApiProperty({ description: 'Additional metadata payload', required: false })
  metadata?: Record<string, any>;

  @ApiProperty({ description: 'Icon identifier', required: false, example: 'GraduationCap' })
  icon?: string;

  @ApiProperty({ description: 'Visual severity/status badge', required: false, example: 'success' })
  severity?: string;
}

/**
 * Response DTO for student timeline
 */
export class StudentTimelineResponseDto {
  @ApiProperty({ description: 'Chronological timeline items', type: [StudentTimelineItemDto] })
  items: StudentTimelineItemDto[];

  @ApiProperty({ description: 'Total matching events count', example: 45 })
  total: number;

  @ApiProperty({ description: 'Whether there are more items to paginate', example: true })
  hasMore: boolean;
}
