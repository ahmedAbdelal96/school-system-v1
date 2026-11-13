export type ComplaintStatus = 'SUBMITTED' | 'UNDER_REVIEW' | 'RESOLVED' | 'REJECTED';

export type ComplaintHistoryAction =
  | 'CREATED'
  | 'STARTED_REVIEW'
  | 'RESOLVED'
  | 'REJECTED'
  | 'PUBLIC_RESPONSE_ADDED'
  | 'INTERNAL_NOTE_ADDED';

export interface ComplaintCategory {
  id: string;
  schoolId?: string | null;
  name: string;
  nameAr?: string | null;
  description?: string | null;
  descriptionAr?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ComplaintAttachmentUpload {
  id: string;
  originalName: string;
  url: string;
  mimeType: string;
  size: number;
}

export interface ComplaintAttachment {
  id: string;
  schoolId: string;
  complaintId: string;
  uploadId: string;
  addedByUserId: string;
  createdAt: string;
  upload?: ComplaintAttachmentUpload;
}

export interface ComplaintHistoryItem {
  id: string;
  schoolId: string;
  complaintId: string;
  oldStatus?: ComplaintStatus | null;
  newStatus: ComplaintStatus;
  action: ComplaintHistoryAction | string;
  reason?: string | null;
  performedByUserId: string;
  createdAt: string;
  performer?: {
    id: string;
    fullName: string;
    nameAr?: string | null;
  };
}

export interface ComplaintPublicResponse {
  id: string;
  schoolId: string;
  complaintId: string;
  response: string;
  createdByUserId: string;
  createdAt: string;
  creator?: {
    id: string;
    fullName: string;
    nameAr?: string | null;
  };
}

export interface ComplaintInternalNote {
  id: string;
  schoolId: string;
  complaintId: string;
  note: string;
  createdByUserId: string;
  createdAt: string;
  creator?: {
    id: string;
    fullName: string;
    nameAr?: string | null;
  };
}

export interface ComplaintItem {
  id: string;
  schoolId: string;
  createdByUserId: string;
  relatedStudentId?: string | null;
  categoryId: string;
  subject: string;
  description: string;
  status: ComplaintStatus;
  createdAt: string;
  updatedAt: string;
  category: ComplaintCategory;
  relatedStudent?: {
    id: string;
    userId: string;
    gradeLevelId?: string | null;
    classId?: string | null;
    users?: {
      fullName: string;
      nameAr?: string | null;
    };
  } | null;
  creator?: {
    id: string;
    fullName: string;
    nameAr?: string | null;
    email?: string | null;
  };
}

export interface ComplaintDetail extends ComplaintItem {
  history?: ComplaintHistoryItem[];
  publicResponses?: ComplaintPublicResponse[];
  internalNotes?: ComplaintInternalNote[];
  attachments?: ComplaintAttachment[];
  allowedActions?: ComplaintStatus[];
}

export interface QueryMyComplaintsParams {
  status?: ComplaintStatus;
  page?: number;
  limit?: number;
}

export interface QueryComplaintsParams extends QueryMyComplaintsParams {
  search?: string;
  categoryId?: string;
  createdByUserId?: string;
  fromDate?: string;
  toDate?: string;
}

export interface CreateComplaintPayload {
  categoryId: string;
  subject: string;
  description: string;
  relatedStudentId?: string;
  attachmentIds?: string[];
}

export interface ChangeComplaintStatusPayload {
  status: ComplaintStatus;
  reason?: string;
  publicResponse?: string;
}

export interface CreatePublicResponsePayload {
  response: string;
}

export interface CreateInternalNotePayload {
  note: string;
}

export interface PaginatedComplaintsResponse {
  data: ComplaintItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}
