/**
 * Grade Levels Module Types
 * Based on backend DTOs from nestjs-school-api-v1/src/modules/grade-levels/
 */

// ============================================================================
// ENUMS
// ============================================================================

export enum StageType {
  Kindergarten = 'Kindergarten',
  PrePrimary = 'PrePrimary',
  Primary = 'Primary',
  MiddleSchool = 'MiddleSchool',
  HighSchool = 'HighSchool',
  Secondary = 'Secondary',
  Tertiary = 'Tertiary',
  Other = 'Other',
}

// ============================================================================
// ENTITIES
// ============================================================================

export interface GradeLevelEntity {
  id: string;
  schoolId: string;
  name: string;
  nameAr?: string | null;
  code: string;
  stage?: StageType | null;
  description?: string | null;
  displayOrder: number;
  isDeleted: boolean;
  deletedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

// ============================================================================
// DTOs
// ============================================================================

export interface CreateGradeLevelDto {
  schoolId: string;
  name: string;
  nameAr?: string;
  code: string;
  stage?: StageType;
  description?: string;
}

export interface UpdateGradeLevelDto {
  name?: string;
  nameAr?: string;
  code?: string;
  stage?: StageType;
  description?: string;
}

export interface ReorderGradeLevelItem {
  id: string;
  displayOrder: number;
}

export interface ReorderGradeLevelsDto {
  schoolId: string;
  items: ReorderGradeLevelItem[];
}

export interface QueryGradeLevelsDto {
  page?: number;
  limit?: number;
  search?: string;
  schoolId?: string;
  sortBy?: 'displayOrder' | 'name' | 'nameAr' | 'code' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
  includeDeleted?: boolean;
}

// ============================================================================
// RESPONSES
// ============================================================================

export interface GradeLevelListResponse {
  data: GradeLevelEntity[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
