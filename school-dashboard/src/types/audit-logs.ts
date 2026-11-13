export type AuditAction =
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'READ'
  | 'LOGIN'
  | 'LOGOUT'
  | 'EXPORT'
  | 'IMPORT'
  | 'RATE_LIMIT_EXCEEDED'
  | 'RATE_LIMIT_POLICY_CREATED'
  | 'RATE_LIMIT_POLICY_UPDATED'
  | 'RATE_LIMIT_POLICY_DELETED';

export type AuditEntity =
  | 'USER'
  | 'STUDENT'
  | 'TEACHER'
  | 'PARENT'
  | 'SCHOOL'
  | 'GRADE'
  | 'EXAM'
  | 'HOMEWORK'
  | 'ATTENDANCE'
  | 'ACTIVITY'
  | 'MEDICAL_RECORD'
  | 'LIBRARY_BOOK'
  | 'TRANSPORT'
  | 'NOTIFICATION'
  | 'ANNOUNCEMENT'
  | 'TIMETABLE'
  | 'PERMISSION'
  | 'ROLE'
  | 'RATE_LIMIT'
  | 'SECURITY';

export interface AuditLogEntity {
  id: string;
  schoolId?: string;
  userId?: string;
  action: AuditAction | string;
  entity: AuditEntity | string;
  entityId?: string;
  oldValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  timestamp: string;
  metadata?: Record<string, unknown>;
  user?: {
    id: string;
    fullName: string;
    nameAr?: string;
    email?: string;
    role?: string;
  };
}

export interface AuditLogSummaryEntity {
  totalLogs: number;
  logsLast24Hours: number;
  logsLast7Days: number;
  logsLast30Days: number;
  topActions: Array<{
    action: string;
    count: number;
  }>;
  topEntities: Array<{
    entity: string;
    count: number;
  }>;
  activeUsers: Array<{
    userId: string;
    userName: string;
    actionCount: number;
  }>;
}

export interface AuditLogListResponse {
  data: AuditLogEntity[];
  page: number;
  limit: number;
  totalPages: number;
  totalItems: number;
}

export interface QueryAuditLogsDto {
  page?: number;
  limit?: number;
  userId?: string;
  action?: AuditAction;
  entity?: AuditEntity;
  entityId?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  ipAddress?: string;
  includeChanges?: boolean;
  sortByDate?: boolean;
}

export const AUDIT_ACTION_OPTIONS: AuditAction[] = [
  'CREATE',
  'UPDATE',
  'DELETE',
  'READ',
  'LOGIN',
  'LOGOUT',
  'EXPORT',
  'IMPORT',
  'RATE_LIMIT_EXCEEDED',
  'RATE_LIMIT_POLICY_CREATED',
  'RATE_LIMIT_POLICY_UPDATED',
  'RATE_LIMIT_POLICY_DELETED',
];

export const AUDIT_ENTITY_OPTIONS: AuditEntity[] = [
  'USER',
  'STUDENT',
  'TEACHER',
  'PARENT',
  'SCHOOL',
  'GRADE',
  'EXAM',
  'HOMEWORK',
  'ATTENDANCE',
  'ACTIVITY',
  'MEDICAL_RECORD',
  'LIBRARY_BOOK',
  'TRANSPORT',
  'NOTIFICATION',
  'ANNOUNCEMENT',
  'TIMETABLE',
  'PERMISSION',
  'ROLE',
  'RATE_LIMIT',
  'SECURITY',
];
