import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ActivityStatus, ActivityCategory } from '../../../../shared/constants/activity.enums';

/**
 *@desc Activity Entity
 *@usedIn API Responses
 */
export class ActivityEntity {
  @ApiProperty({
    description: 'Activity ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  schoolId: string;

  @ApiProperty({
    description: 'Activity name',
    example: 'Football Club',
  })
  name: string;

  @ApiPropertyOptional({
    description: 'Activity name in Arabic',
    example: 'Football Club',
  })
  nameAr?: string;

  @ApiPropertyOptional({
    description: 'Activity description',
    example: 'Weekly football training and matches for students',
  })
  description?: string;

  @ApiPropertyOptional({
    description: 'Activity category',
    example: 'Sports',
  })
  category?: string;

  @ApiPropertyOptional({
    description: 'Activity location',
    example: 'School Football Field',
  })
  location?: string;

  @ApiPropertyOptional({
    description: 'Start date',
    example: '2025-01-15T00:00:00Z',
  })
  startDate?: Date;

  @ApiPropertyOptional({
    description: 'End date',
    example: '2025-06-15T00:00:00Z',
  })
  endDate?: Date;

  @ApiPropertyOptional({
    description: 'Maximum number of participants',
    example: 30,
  })
  maxParticipants?: number;

  @ApiProperty({
    description: 'Current number of participants',
    example: 25,
  })
  currentParticipants: number;

  @ApiProperty({
    description: 'Activity status',
    enum: ActivityStatus,
    example: 'Active',
  })
  status: ActivityStatus;

  @ApiProperty({
    description: 'Creation timestamp',
    example: '2025-01-01T10:00:00Z',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Last update timestamp',
    example: '2025-01-01T10:00:00Z',
  })
  updatedAt: Date;

  @ApiPropertyOptional({
    description: 'Supervisors of the activity',
    type: [Object],
  })
  supervisors?: Array<{
    id: string;
    teacherId: string;
    role?: string;
    teacher?: {
      id: string;
      fullName: string;
      nameAr?: string;
    };
  }>;

  @ApiPropertyOptional({
    description: 'Registered participants',
    type: [Object],
  })
  registrations?: Array<{
    id: string;
    studentId: string;
    status: string;
    registeredAt: Date;
    student?: {
      id: string;
      studentCode?: string;
      fullName: string;
      nameAr?: string;
    };
  }>;

  @ApiPropertyOptional({
    description: 'Activity statistics',
  })
  stats?: {
    totalRegistrations: number;
    activeRegistrations: number;
    averageAttendance?: number;
    averageRating?: number;
    totalFeedbacks: number;
  };
}

export class ActivitySupervisorEntity {
  @ApiProperty({
    description: 'Supervisor ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'Activity ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  activityId: string;

  @ApiProperty({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  schoolId: string;

  @ApiProperty({
    description: 'Teacher ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  teacherId: string;

  @ApiPropertyOptional({
    description: 'Supervisor role',
    example: 'Head Coach',
  })
  role?: string;

  @ApiProperty({
    description: 'Creation timestamp',
    example: '2025-01-01T10:00:00Z',
  })
  createdAt: Date;

  @ApiPropertyOptional({
    description: 'Teacher data',
  })
  teacher?: {
    id: string;
    fullName: string;
    nameAr?: string;
    email?: string;
  };
}

export class ActivityRegistrationEntity {
  @ApiProperty({
    description: 'Registration ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'Activity ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  activityId: string;

  @ApiProperty({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  schoolId: string;

  @ApiProperty({
    description: 'Student ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  studentId: string;

  @ApiProperty({
    description: 'Registration status',
    example: 'registered',
  })
  status: string;

  @ApiProperty({
    description: 'Registration timestamp',
    example: '2025-01-01T10:00:00Z',
  })
  registeredAt: Date;

  @ApiProperty({
    description: 'Creation timestamp',
    example: '2025-01-01T10:00:00Z',
  })
  createdAt: Date;

  @ApiPropertyOptional({
    description: 'Student data',
  })
  student?: {
    id: string;
    studentCode?: string;
    fullName: string;
    nameAr?: string;
    gradeLevel?: {
      name: string;
      nameAr?: string;
    };
    class?: {
      name: string;
      nameAr?: string;
    };
  };

  @ApiPropertyOptional({
    description: 'Activity data',
  })
  activity?: {
    id: string;
    name: string;
    nameAr?: string;
    category?: string;
    location?: string;
  };
}

export class ActivitySessionAttendanceEntity {
  @ApiProperty({
    description: 'Attendance ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'Activity ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  activityId: string;

  @ApiProperty({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  schoolId: string;

  @ApiProperty({
    description: 'Student ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  studentId: string;

  @ApiProperty({
    description: 'Attendance date',
    example: '2025-01-15T00:00:00Z',
  })
  date: Date;

  @ApiProperty({
    description: 'Attendance status',
    example: 'Present',
  })
  status: string;

  @ApiProperty({
    description: 'Creation timestamp',
    example: '2025-01-15T10:00:00Z',
  })
  createdAt: Date;

  @ApiPropertyOptional({
    description: 'Student data',
  })
  student?: {
    id: string;
    fullName: string;
    nameAr?: string;
  };

  @ApiPropertyOptional({
    description: 'Activity data',
  })
  activity?: {
    id: string;
    name: string;
    nameAr?: string;
  };
}

export class ActivityFeedbackEntity {
  @ApiProperty({
    description: 'Feedback ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'Activity ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  activityId: string;

  @ApiProperty({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  schoolId: string;

  @ApiProperty({
    description: 'Student ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  studentId: string;

  @ApiProperty({
    description: 'Submitted by',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  submittedBy: string;

  @ApiPropertyOptional({
    description: 'Rating (1-5)',
    example: 5,
  })
  rating?: number;

  @ApiPropertyOptional({
    description: 'Feedback',
    example: 'Great activity! Really enjoyed the training sessions.',
  })
  feedback?: string;

  @ApiProperty({
    description: 'Submitted at',
    example: '2025-01-15T10:00:00Z',
  })
  submittedAt: Date;

  @ApiProperty({
    description: 'Creation timestamp',
    example: '2025-01-15T10:00:00Z',
  })
  createdAt: Date;

  @ApiPropertyOptional({
    description: 'Student data',
  })
  student?: {
    id: string;
    fullName: string;
    nameAr?: string;
  };

  @ApiPropertyOptional({
    description: 'Submitted by data',
  })
  submitter?: {
    id: string;
    fullName: string;
    nameAr?: string;
  };
}

// Response DTOs
export class PaginatedActivitiesResponse {
  @ApiProperty({
    type: [ActivityEntity],
    description: 'List of activities',
  })
  data: ActivityEntity[];

  @ApiProperty({
    description: 'Current page',
    example: 1,
  })
  page: number;

  @ApiProperty({
    description: 'Number of items per page',
    example: 10,
  })
  limit: number;

  @ApiProperty({
    description: 'Total number of pages',
    example: 5,
  })
  totalPages: number;

  @ApiProperty({
    description: 'Total number of items',
    example: 50,
  })
  totalItems: number;
}

export class PaginatedActivityRegistrationsResponse {
  @ApiProperty({
    type: [ActivityRegistrationEntity],
    description: 'List of registrations',
  })
  data: ActivityRegistrationEntity[];

  @ApiProperty({
    description: 'Current page',
    example: 1,
  })
  page: number;

  @ApiProperty({
    description: 'Number of items per page',
    example: 10,
  })
  limit: number;

  @ApiProperty({
    description: 'Total number of pages',
    example: 5,
  })
  totalPages: number;

  @ApiProperty({
    description: 'Total number of items',
    example: 50,
  })
  totalItems: number;
}

export class PaginatedActivityAttendanceResponse {
  @ApiProperty({
    type: [ActivitySessionAttendanceEntity],
    description: 'List of attendance records',
  })
  data: ActivitySessionAttendanceEntity[];

  @ApiProperty({
    description: 'Current page',
    example: 1,
  })
  page: number;

  @ApiProperty({
    description: 'Number of items per page',
    example: 10,
  })
  limit: number;

  @ApiProperty({
    description: 'Total number of pages',
    example: 5,
  })
  totalPages: number;

  @ApiProperty({
    description: 'Total number of items',
    example: 50,
  })
  totalItems: number;
}

export class PaginatedActivityFeedbackResponse {
  @ApiProperty({
    type: [ActivityFeedbackEntity],
    description: 'List of feedbacks',
  })
  data: ActivityFeedbackEntity[];

  @ApiProperty({
    description: 'Current page',
    example: 1,
  })
  page: number;

  @ApiProperty({
    description: 'Number of items per page',
    example: 10,
  })
  limit: number;

  @ApiProperty({
    description: 'Total number of pages',
    example: 5,
  })
  totalPages: number;

  @ApiProperty({
    description: 'Total number of items',
    example: 50,
  })
  totalItems: number;
}

export class ActivityStatsEntity {
  @ApiProperty({
    description: 'Total number of activities',
    example: 25,
  })
  totalActivities: number;

  @ApiProperty({
    description: 'Active activities',
    example: 20,
  })
  activeActivities: number;

  @ApiProperty({
    description: 'Total registrations',
    example: 450,
  })
  totalRegistrations: number;

  @ApiProperty({
    description: 'Average participants per activity',
    example: 18,
  })
  averageParticipantsPerActivity: number;

  @ApiProperty({
    description: 'Most popular categories',
    example: [
      { category: 'Sports', count: 8 },
      { category: 'Arts', count: 6 },
      { category: 'Science', count: 4 },
    ],
  })
  popularCategories: Array<{
    category: string;
    count: number;
  }>;

  @ApiProperty({
    description: 'Average rating',
    example: 4.2,
  })
  averageRating: number;
}
