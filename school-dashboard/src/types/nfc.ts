import type { PaginatedResponse } from '@/lib/api/types';

export const NFC_TAG_STATUSES = ['UNASSIGNED', 'ACTIVE', 'INACTIVE', 'LOST', 'STOLEN', 'BROKEN', 'REPLACED'] as const;
export type NfcTagStatus = (typeof NFC_TAG_STATUSES)[number];

export const NFC_CARD_USAGE_TYPES = ['GATE_ENTRY', 'GATE_EXIT', 'CAFETERIA_PURCHASE'] as const;
export type CardUsageType = (typeof NFC_CARD_USAGE_TYPES)[number];

export const NFC_CARD_LIFECYCLE_EVENT_TYPES = [
  'ISSUED',
  'ASSIGNED',
  'ACTIVATED',
  'DEACTIVATED',
  'LOST',
  'STOLEN',
  'BROKEN',
  'REPLACED',
] as const;
export type NfcCardLifecycleEventType = (typeof NFC_CARD_LIFECYCLE_EVENT_TYPES)[number];

export interface QueryNfcTagsDto {
  status?: NfcTagStatus;
  studentId?: string;
  q?: string;
}

export interface QueryAssignableNfcStudentsDto {
  page?: number;
  limit?: number;
  search?: string;
}

export interface NfcAssignableStudent {
  id: string;
  studentCode: string;
  fullName: string;
  nameAr: string;
  gradeName: string;
  gradeNameAr: string;
  className: string;
  classNameAr: string;
}

export interface NfcAssignableStudentsResponse {
  data: NfcAssignableStudent[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

export interface QueryNfcCardHistoryDto {
  page?: number;
  limit?: number;
  from?: string;
  to?: string;
}

export interface QueryNfcUsageDto {
  studentId?: string;
  tagUid?: string;
  deviceId?: string;
  usageType?: CardUsageType;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface CreateNfcTagDto {
  tagUid: string;
}

export interface UpdateNfcTagDto {
  tagUid?: string;
}

export interface AssignNfcTagDto {
  studentId: string;
}

export interface ReplaceNfcTagDto {
  newTagUid: string;
}

export interface NfcTagEntity {
  id: string;
  schoolId?: string | null;
  studentId?: string | null;
  previousStudentId?: string | null;
  tagUid: string;
  status: NfcTagStatus;
  issuedAt?: string | null;
  assignedAt?: string | null;
  activatedAt?: string | null;
  deactivatedAt?: string | null;
  brokenAt?: string | null;
  lostAt?: string | null;
  stolenAt?: string | null;
  replacedAt?: string | null;
  replacedByTagId?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface NfcTagReplacementResponseEntity {
  oldTag: NfcTagEntity;
  newTag: NfcTagEntity;
}

export interface NfcCardLifecycleEventEntity {
  id: string;
  schoolId: string;
  tagId: string;
  studentId?: string | null;
  previousTagId?: string | null;
  newTagId?: string | null;
  eventType: NfcCardLifecycleEventType | string;
  eventAt: string;
  reason?: string | null;
  metadata?: Record<string, unknown> | null;
  createdBy?: string | null;
  createdAt: string;
}

export interface NfcCardHistoryResponseEntity {
  items: NfcCardLifecycleEventEntity[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface NfcCardUsageLogEntity {
  id: string;
  schoolId: string;
  eventId: string;
  deviceId: string;
  studentId: string;
  tagId: string;
  tagUid: string;
  usageType: CardUsageType | string;
  locationType: string;
  locationId?: string | null;
  locationName?: string | null;
  occurredAt: string;
  relatedAttendanceId?: string | null;
  relatedOrderId?: string | null;
  payloadSnapshot?: Record<string, unknown> | null;
  createdAt: string;
}

export interface NfcUsageTimelineResponseEntity {
  items: NfcCardUsageLogEntity[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface NfcScanStudentSummaryEntity {
  id: string;
  schoolId: string;
  userId?: string | null;
  gradeLevelId?: string | null;
  classId?: string | null;
  status?: string;
}

export interface NfcScanEventEntity {
  id: string;
  schoolId: string;
  deviceId: string;
  deviceUid?: string | null;
  eventType: string;
  externalEventId?: string | null;
  occurredAt: string;
  receivedAt: string;
  payload: Record<string, unknown>;
  status: string;
  idempotencyKey: string;
  errorReason?: string | null;
  processedAt?: string | null;
  createdAt: string;
}

export interface NfcScanResolutionEntity {
  event: NfcScanEventEntity;
  tag?: NfcTagEntity;
  student?: NfcScanStudentSummaryEntity;
  status: string;
  errorReason?: string | null;
}

export type NfcPaginatedResponse<T> = PaginatedResponse<T>;
