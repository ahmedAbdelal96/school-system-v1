/**
 * Subject Materials Types
 * Mapped from: nestjs-school-api-v1/src/modules/subject-materials/
 */

// ─── Enum ─────────────────────────────────────────────────────────────────────

export type MaterialType = 'Link' | 'PDF' | 'Image' | 'Video' | 'Document';

// ─── Entity ───────────────────────────────────────────────────────────────────

export interface SubjectMaterialEntity {
  id: string;
  schoolId?: string;
  subjectId?: string;
  teacherId?: string;
  title: string;
  titleAr?: string;
  description?: string;
  materialType: MaterialType;
  fileUrl?: string;
  externalUrl?: string;
  fileSize?: number;
  viewCount?: number;
  downloadCount?: number;
  isVisible?: boolean;
  uploadedAt?: string;
  createdAt?: string;
  updatedAt?: string;
  // Related data (joined)
  subjectName?: string;
  subjectNameAr?: string;
  teacherName?: string;
  teacherNameAr?: string;
}

// ─── List Response ────────────────────────────────────────────────────────────

export interface SubjectMaterialListResponse {
  data: SubjectMaterialEntity[];
  total: number;
  page: number;
  limit: number;
}

// ─── Stats ────────────────────────────────────────────────────────────────────

export interface SubjectMaterialStatsEntity {
  totalMaterials: number;
  visibleMaterials: number;
  hiddenMaterials: number;
  totalViews: number;
  totalDownloads: number;
  materialsByType: Record<string, number>;
  recentUploads: SubjectMaterialEntity[];
}

// ─── Query DTO ────────────────────────────────────────────────────────────────

export interface QuerySubjectMaterialsDto {
  page?: number;
  limit?: number;
  subjectId?: string;
  teacherId?: string;
  materialType?: MaterialType;
  search?: string;
  isVisible?: boolean;
  uploadedFrom?: string;
  uploadedTo?: string;
  sortBy?:
    | 'uploadedAt'
    | 'title'
    | 'materialType'
    | 'isVisible'
    | 'viewCount'
    | 'downloadCount'
    | 'createdAt'
    | 'updatedAt';
  sortOrder?: 'asc' | 'desc';
}

// ─── Create / Update DTOs ─────────────────────────────────────────────────────

export interface CreateSubjectMaterialDto {
  subjectId: string;
  teacherId?: string;
  title: string;
  titleAr?: string;
  description?: string;
  materialType: MaterialType;
  fileUrl?: string;
  externalUrl?: string;
  fileSize?: number;
  isVisible?: boolean;
}

export type UpdateSubjectMaterialDto = Partial<CreateSubjectMaterialDto>;
