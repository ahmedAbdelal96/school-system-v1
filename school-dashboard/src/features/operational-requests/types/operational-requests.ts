export type OperationalRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type OperationalRequestKind =
  | 'STUDENT_ABSENCE'
  | 'STUDENT_EARLY_LEAVE'
  | 'STAFF_LEAVE'
  | 'STAFF_GENERAL_REQUEST';

export interface OperationalRequest {
  id: string;
  kind: OperationalRequestKind;
  status: OperationalRequestStatus;
  schoolId: string;
  requester: { id: string; fullName: string; nameAr?: string | null };
  student?: { id: string; studentCode: string; fullName: string; nameAr?: string | null } | null;
  fromDate: string;
  toDate: string;
  requestedLeaveTime?: string | null;
  reason: string;
  note?: string | null;
  details?: string | null;
  pickupDetails?: string | null;
  academicContext?: { academicYearId: string; gradeLevelId: string; classId?: string | null } | null;
  review?: { reviewedBy?: string | null; reviewedAt?: string | null; comment?: string | null } | null;
  attachments: Array<{ id: string; uploadId: string; name: string; url: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface OperationalRequestListResponse {
  data: OperationalRequest[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

export interface ParentAbsencePayload {
  fromDate: string;
  toDate?: string;
  reason: string;
  note?: string;
  attachmentIds?: string[];
  idempotencyKey?: string;
}

export interface EarlyLeavePayload {
  date: string;
  requestedLeaveTime: string;
  reason: string;
  pickupDetails?: string;
  attachmentIds?: string[];
  idempotencyKey?: string;
}

export interface StaffRequestPayload {
  requestType: 'LEAVE' | 'GENERAL_REQUEST';
  startDate: string;
  endDate: string;
  reason: string;
  details?: string;
  attachmentIds?: string[];
  idempotencyKey?: string;
}

export interface RequestListParams {
  page?: number;
  limit?: number;
  status?: OperationalRequestStatus;
  parentType?: 'ABSENCE' | 'EARLY_LEAVE';
  staffType?: 'LEAVE' | 'GENERAL_REQUEST';
}
