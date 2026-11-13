/**
 * Notifications Types
 * Mapped from: nestjs-school-api-v1/src/modules/notifications/
 */

// ─── Enums ───────────────────────────────────────────────────────────────────

export type NotificationType =
  | 'System'
  | 'Academic'
  | 'Attendance'
  | 'Payment'
  | 'Activity'
  | 'Message'
  | 'Announcement'
  | 'Alert';

export type NotificationPriority = 'Low' | 'Medium' | 'High' | 'Urgent';

// ─── Entities ────────────────────────────────────────────────────────────────

export interface NotificationEntity {
  id: string;
  schoolId: string;
  userId: string;
  type: NotificationType;
  priority: NotificationPriority;
  title: string;
  titleAr?: string;
  body: string;
  data?: Record<string, unknown>;
  isRead: boolean;
  readAt?: string;
  isSent: boolean;
  sentAt?: string;
  scheduledFor?: string;
  expiresAt?: string;
  actionUrl?: string;
  imageUrl?: string;
  sendPushEnabled: boolean;
  sendEmailEnabled: boolean;
  sendSmsEnabled: boolean;
  createdAt: string;
  updatedAt: string;
  user?: {
    id: string;
    fullName: string;
    nameAr?: string;
    avatar?: string;
  };
}

export interface NotificationTemplateEntity {
  id: string;
  schoolId?: string;
  type: NotificationType;
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
  variables: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

// ─── Paginated Responses ──────────────────────────────────────────────────────

export interface NotificationListResponse {
  data: NotificationEntity[];
  page: number;
  limit: number;
  totalPages: number;
  totalItems: number;
  unreadCount: number;
}

export interface NotificationTemplateListResponse {
  data: NotificationTemplateEntity[];
  page: number;
  limit: number;
  totalPages: number;
  totalItems: number;
}

// ─── Query DTOs ───────────────────────────────────────────────────────────────

export interface QueryNotificationsDto {
  page?: number;
  limit?: number;
  type?: NotificationType;
  isRead?: boolean;
  isSent?: boolean;
  search?: string;
  scheduledOnly?: boolean;
  includeExpired?: boolean;
}

export interface QueryNotificationTemplatesDto {
  page?: number;
  limit?: number;
  type?: NotificationType;
  isActive?: boolean;
  search?: string;
  systemOnly?: boolean;
  schoolOnly?: boolean;
}

export type NotificationRecipientRole =
  | 'Superadmin'
  | 'ITSupport'
  | 'Admin'
  | 'Manager'
  | 'ITSchool'
  | 'HR'
  | 'Teacher'
  | 'Student'
  | 'Parent'
  | 'Staff'
  | 'Guest'
  | 'Librarian'
  | 'Accountant'
  | 'Nurse'
  | 'CafeteriaStaff'
  | 'BusDriver'
  | 'Counselor'
  | 'Receptionist'
  | 'Security'
  | 'Auditor'
  | 'Developer'
  | 'Other';

export type NotificationRecipientStatus =
  | 'Active'
  | 'Inactive'
  | 'Suspended'
  | 'Pending'
  | 'Locked'
  | 'Deleted';

export interface NotificationRecipientEntity {
  id: string;
  fullName: string;
  nameAr?: string;
  email?: string;
  phone?: string;
  role: NotificationRecipientRole;
  status: NotificationRecipientStatus;
  classId?: string;
  className?: string;
  classNameAr?: string;
  gradeLevelId?: string;
  gradeLevelName?: string;
  gradeLevelNameAr?: string;
  parentLinkedStudentsCount: number;
}

export interface NotificationRecipientsResponse {
  data: NotificationRecipientEntity[];
  page: number;
  limit: number;
  totalPages: number;
  totalItems: number;
}

export interface QueryNotificationRecipientsDto {
  page?: number;
  limit?: number;
  search?: string;
  role?: NotificationRecipientRole;
  status?: NotificationRecipientStatus;
  classId?: string;
  gradeLevelId?: string;
  requiresEmail?: boolean;
  requiresPhone?: boolean;
}

// ─── Send DTOs ────────────────────────────────────────────────────────────────

export interface SendNotificationDto {
  userId: string;
  type: NotificationType;
  priority?: NotificationPriority;
  title: string;
  titleAr?: string;
  body: string;
  data?: Record<string, unknown>;
  actionUrl?: string;
  imageUrl?: string;
  scheduledFor?: string;
  expiresAt?: string;
  sendPushEnabled?: boolean;
  sendEmailEnabled?: boolean;
  sendSmsEnabled?: boolean;
  idempotencyKey?: string;
}

export interface BulkSendNotificationDto {
  userIds: string[];
  type: NotificationType;
  priority?: NotificationPriority;
  title: string;
  titleAr?: string;
  body: string;
  data?: Record<string, unknown>;
  actionUrl?: string;
  imageUrl?: string;
  scheduledFor?: string;
  expiresAt?: string;
  sendPushEnabled?: boolean;
  sendEmailEnabled?: boolean;
  sendSmsEnabled?: boolean;
  idempotencyKey?: string;
}

// ─── Template DTOs ────────────────────────────────────────────────────────────

export interface CreateNotificationTemplateDto {
  type: NotificationType;
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
  variables?: string[];
  isActive?: boolean;
}

export type UpdateNotificationTemplateDto = Partial<CreateNotificationTemplateDto>;
