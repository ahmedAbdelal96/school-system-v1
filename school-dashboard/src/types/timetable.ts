/**
 * Timetable Module Types
 * Based on backend DTOs and Entities
 */

import { School, AcademicYear, Class, Subject, User } from './school';

export type DayOfWeek = 
  | 'Monday' 
  | 'Tuesday' 
  | 'Wednesday' 
  | 'Thursday' 
  | 'Friday' 
  | 'Saturday' 
  | 'Sunday';

export type TimetableStatus = 'active' | 'cancelled' | 'substituted' | 'rescheduled';

export interface TimetableEntity {
  id: string;
  schoolId: string;
  academicYearId?: string | null;
  classId: string;
  subjectId: string;
  teacherId?: string | null;
  termId?: string | null;
  dayOfWeek: string;
  startTime: string; // ISO String or HH:mm from backend
  endTime: string;   // ISO String or HH:mm from backend
  periodNumber?: number | null;
  location?: string | null;
  status?: TimetableStatus | null;
  originalTeacherId?: string | null;
  substitutionDate?: string | null;
  substitutionReason?: string | null;
  createdAt: string;
  updatedAt: string;

  // Flattened relation names for API response
  schoolName?: string;
  className?: string;
  subjectName?: string;
  teacherName?: string;
  academicYearName?: string;
  termName?: string;

  // Full relations (if included)
  school?: School;
  academicYear?: AcademicYear;
  class?: Class;
  subject?: Subject;
  teacher?: User;
}

export interface CreateTimetableDto {
  schoolId: string;
  academicYearId?: string;
  classId: string;
  subjectId: string;
  teacherId?: string;
  termId?: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  periodNumber?: number;
  location?: string;
}

export interface UpdateTimetableDto extends Partial<CreateTimetableDto> {
  status?: TimetableStatus;
}

export interface QueryTimetablesDto {
  page?: number;
  limit?: number;
  schoolId?: string;
  academicYearId?: string;
  classId?: string;
  subjectId?: string;
  teacherId?: string;
  termId?: string;
  dayOfWeek?: string;
  status?: string;
  location?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedTimetablesResponse {
  data: TimetableEntity[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

export interface ConflictCheckDto {
  schoolId: string;
  academicYearId?: string;
  termId?: string;
  teacherId?: string;
  classId?: string;
  location?: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  excludeId?: string;
}

export interface TimetableConflict {
  type: 'teacher' | 'class' | 'room';
  message: string;
  conflictingTimetable: {
    id: string;
    className?: string;
    subjectName?: string;
    teacherName?: string;
    location?: string;
    startTime?: string;
    endTime?: string;
  };
}

export interface ConflictCheckResponse {
  hasConflict: boolean;
  conflicts: TimetableConflict[];
}

export interface BulkCreateTimetableDto {
  schoolId: string;
  academicYearId?: string;
  entries: CreateTimetableDto[];
}

export interface BulkCreateResponse {
  created: number;
  failed: number;
  total: number;
  errors?: Array<{ index: number; message: string }>;
}

export interface FreeSlotResponse {
  startTime: string;
  endTime: string;
}
