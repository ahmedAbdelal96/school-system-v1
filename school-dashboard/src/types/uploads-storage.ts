export type FileCategory = 'Avatar' | 'Logo' | 'Document' | 'Image' | 'Video' | 'Audio' | 'Other';

export type FileAccessLevel = 'Public' | 'Private' | 'School' | 'Authorized';

export interface UploadEntity {
  id: string;
  schoolId: string | null;
  fileName: string;
  originalName: string;
  mimeType: string;
  size: number;
  extension: string;
  path: string;
  url: string;
  storageProvider: string;
  category: FileCategory;
  accessLevel: FileAccessLevel;
  relatedEntity: string | null;
  relatedEntityId: string | null;
  width: number | null;
  height: number | null;
  thumbnailPath: string | null;
  thumbnailUrl: string | null;
  uploadedBy: string;
  uploadedAt: string;
  isDeleted: boolean;
  deletedAt: string | null;
  deletedBy: string | null;
  createdAt: string;
  updatedAt: string;
  uploader?: {
    id: string;
    fullName: string;
    email: string;
  };
}

export interface QueryUploadsDto {
  page?: number;
  limit?: number;
  category?: FileCategory;
  accessLevel?: FileAccessLevel;
  relatedEntity?: string;
  relatedEntityId?: string;
  uploadedBy?: string;
  includeDeleted?: boolean;
}

export interface UploadListResponse {
  data: UploadEntity[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface UploadStatsResponse {
  total: number;
  active: number;
  deleted: number;
  totalSize: number;
  provider: string;
  byCategory: Array<{
    category: FileCategory;
    count: number;
  }>;
}

export interface UploadFilePayload {
  file: File;
  category: FileCategory;
  accessLevel?: FileAccessLevel;
  relatedEntity?: string;
  relatedEntityId?: string;
  generateThumbnail?: boolean;
  compress?: boolean;
}

export const FILE_CATEGORY_OPTIONS: FileCategory[] = [
  'Avatar',
  'Logo',
  'Document',
  'Image',
  'Video',
  'Audio',
  'Other',
];

export const FILE_ACCESS_OPTIONS: FileAccessLevel[] = ['Public', 'Private', 'School', 'Authorized'];
