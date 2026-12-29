export interface ActivityEntity {
  id: string;
  schoolId: string;
  name: string;
  nameAr?: string;
  description?: string;
  category?: string;
  location?: string;
  startDate?: string;
  endDate?: string;
  maxParticipants?: number;
  currentParticipants: number;
  status: 'ACTIVE' | 'INACTIVE' | 'COMPLETED' | 'CANCELLED';
  createdAt: string;
  updatedAt: string;
  
  // Relations
  supervisors?: ActivitySupervisorEntity[];
  registrations?: ActivityRegistrationEntity[];
  stats?: ActivityStats;
}

export interface ActivitySupervisorEntity {
  id: string;
  activityId: string;
  teacherId: string;
  role?: string;
  createdAt: string;
  teacher?: {
    id: string;
    fullName: string;
    nameAr?: string;
  };
}

export interface ActivityRegistrationEntity {
  id: string;
  activityId: string;
  studentId: string;
  status: string;
  registeredAt: string;
  student?: {
    id: string;
    userId: string;
    studentCode?: string;
    // Normalized for frontend convenience if backend differs, but typically:
    user?: {
        fullName: string;
        email?: string;
        avatar?: string;
    };
    // Fallback if backend flattens it
    fullName?: string;
    nameAr?: string;
    
    gradeLevel?: { name: string; nameAr?: string };
    class?: { name: string; nameAr?: string };
  };
}

export enum AttendanceStatus {
  Present = 'Present',
  Absent = 'Absent',
  Late = 'Late',
  Boarded = 'Boarded',
  Left = 'Left', // For transport maybe, but standardizing
}

export interface ActivityAttendanceEntity {
  id: string;
  activityId: string;
  schoolId?: string;
  studentId: string;
  date: string;
  status: AttendanceStatus;
  checkInTime?: string;
  checkOutTime?: string;
  notes?: string;
  recordedById?: string;
  createdAt: string;
  updatedAt: string;
  // Joined fields from backend
  activityName?: string;
  activityNameAr?: string;
  activityCategory?: string;
  studentName?: string;
  studentNameAr?: string;
  studentCode?: string;
  studentClass?: string;
  student?: {
    id: string;
    user?: {
        fullName: string;
        nameAr?: string | null;
        avatar?: string | null;
    };
    class?: { id: string; name: string };
    gradeLevel?: { id: string; name: string };
  };
}

export interface ActivityAttendanceStatsEntity {
    totalSessions: number;
    totalPresent: number;
    totalAbsent: number;
    attendanceRate: number;
}

export interface StudentActivitySummaryEntity {
    activityId: string;
    activityName: string;
    totalSessions: number;
    attended: number;
    absent: number;
    attendanceRate: number;
}

export interface ActivityFeedbackEntity {
  id: string;
  activityId: string;
  studentId: string;
  submittedBy: string;
  rating?: number;
  feedback?: string;
  submittedAt: string;
  createdAt: string;
  student?: {
    id: string;
    fullName: string; // Check if this also needs user.fullName
    nameAr?: string;
  };
}

export interface ActivityStats {
  totalRegistrations: number;
  activeRegistrations: number;
  averageAttendance?: number;
  averageRating?: number;
  totalFeedbacks: number;
}

// Request DTOs
export interface CreateActivityDto {
  name: string;
  nameAr?: string;
  description?: string;
  category?: string;
  location?: string;
  startDate?: string;
  endDate?: string;
  maxParticipants?: number;
  status?: string;
}

export interface UpdateActivityDto extends Partial<CreateActivityDto> {}

export interface AddSupervisorDto {
  teacherId: string;
  role?: string;
}

export interface RegisterStudentDto {
  studentId: string;
}

export interface MarkAttendanceDto {
  studentId: string;
  date: string;
  status: string;
}

export interface MarkActivityAttendanceDto {
    activityId: string;
    date: string;
    studentStatuses: Record<string, AttendanceStatus>;
}

export interface SubmitFeedbackDto {
  studentId: string;
  rating: number;
  feedback?: string;
}

// Query DTOs
export interface ActivityQueryDto {
  page?: number;
  limit?: number;
  search?: string;
  status?: 'Active' | 'Inactive' | 'Completed' | 'Cancelled';
  category?: 'Sports' | 'Arts' | 'Science' | 'Music' | 'Other';
  location?: string;
  startDate?: string;
  endDate?: string;
  sortBy?: 'createdAt' | 'name' | 'startDate' | 'currentParticipants';
  sortOrder?: 'asc' | 'desc';
  includeSupervisors?: boolean;
  includeRegistrations?: boolean;
  includeStats?: boolean;
}

export interface ActivityRegistrationsQueryDto {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
}

export interface ActivityAttendanceQueryDto {
  page?: number;
  limit?: number;
  search?: string;
  activityId?: string;
  studentId?: string;
  status?: AttendanceStatus;
  date?: string;
  dateFrom?: string;
  dateTo?: string;
  sortBy?: 'date' | 'status' | 'activityId' | 'studentId';
  sortOrder?: 'asc' | 'desc';
}

// Responses
export interface ActivityListResponse {
  data: ActivityEntity[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface RegistrationsListResponse {
  data: ActivityRegistrationEntity[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface AttendanceListResponse {
  data: ActivityAttendanceEntity[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}
