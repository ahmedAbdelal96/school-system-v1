/**
 * Students Module Types
 * Based on backend DTOs from nestjs-school-api-v1/src/modules/students/dto/
 * And Entities from nestjs-school-api-v1/src/modules/students/entities/
 */

export enum StudentStatus {
  Active = 'Active',
  Inactive = 'Inactive',
  Suspended = 'Suspended',
  Graduated = 'Graduated',
  Transferred = 'Transferred',
}

export enum NotificationChannel {
  SMS = 'sms',
  EMAIL = 'email',
  WHATSAPP = 'whatsapp',
}

export interface CreateStudentDto {
  userId: string;
  schoolId: string;
  gradeLevelId: string;
  classId?: string;
  status?: StudentStatus;
}

export interface UpdateStudentDto {
  birthDate?: string;
  gender?: string;
  nationality?: string;
  address?: string;
  nationalId?: string;
}

export type Student = StudentEntity;

export interface StudentQueryDto {
  page?: number;
  limit?: number;
  search?: string;
  schoolId?: string;
  classId?: string;
  gradeLevelId?: string;
  status?: StudentStatus;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface StudentEntity {
  id: string;
  userId: string;
  schoolId: string;
  gradeLevelId: string | null;
  studentCode: string;
  classId: string | null;
  currentPlacementStatus?: 'assigned' | 'pending' | 'unassigned';
  status: StudentStatus;
  createdAt: string;
  updatedAt: string;
  admissionStatus?: string;
  admissionNumber?: string | null;
  birthDate?: string | null;
  gender?: string | null;
  nationality?: string | null;
  address?: string | null;
  nationalId?: string | null;
  
  // Relations
  user?: {
    id: string;
    fullName: string;
    email: string | null;
    phone: string | null;
    avatar: string | null;
    nameAr: string | null;
  };
  users?: StudentEntity['user'];
  school?: {
    id: string;
    name: string;
    nameAr: string | null;
  };
  class?: {
    id: string;
    name: string;
    nameAr: string | null;
  };
  gradeLevel?: {
    id: string;
    name: string;
    nameAr: string | null;
  };
}

export interface StudentListResponse {
  data: StudentEntity[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface StudentRadarMetrics {
  academicScore: number | null;
  attendanceScore: number | null;
  financialScore: number | null;
  behavioralScore: number | null;
  overallHealthScore: number | null;
}

export interface StudentAlertItem {
  id: string;
  type: 'FINANCIAL' | 'ATTENDANCE' | 'MEDICAL' | 'BEHAVIORAL' | 'ACADEMIC';
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  title: string;
  titleAr: string;
  message: string;
  messageAr: string;
  actionTab: string;
  actionLabel: string;
  actionLabelAr: string;
  createdAt: string;
}

export interface StudentSiblingItem {
  studentId: string;
  fullName: string;
  fullNameAr?: string;
  avatarUrl?: string;
  gradeLevelName?: string;
  className?: string;
  status: string;
  relationship?: string;
}

export interface StudentIntelligenceData {
  studentId: string;
  radar: StudentRadarMetrics;
  alerts: StudentAlertItem[];
  siblings: StudentSiblingItem[];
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
  truancyRisk: 'LOW' | 'MEDIUM' | 'HIGH' | null;
}

export interface StudentTimelineItem {
  id: string;
  timestamp: string;
  category: 'ACADEMIC' | 'ATTENDANCE' | 'FINANCE' | 'HEALTH' | 'BEHAVIOR' | 'ADMINISTRATIVE' | string;
  eventType: string;
  title: string;
  titleAr: string;
  description?: string;
  descriptionAr?: string;
  metadata?: Record<string, any>;
  icon?: string;
  severity?: string;
}

export interface StudentTimelineQueryParams {
  category?: string;
  limit?: number;
  offset?: number;
  startDate?: string;
  endDate?: string;
}

export interface StudentTimelineResponse {
  items: StudentTimelineItem[];
  total: number;
  hasMore: boolean;
}
