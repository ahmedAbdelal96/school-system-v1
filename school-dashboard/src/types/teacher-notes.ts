/**
 * Teacher Notes Types
 * Contract: nestjs-school-api-v1/src/modules/teacher-notes
 */

export interface TeacherNoteEntity {
  id: string;
  schoolId?: string;
  studentId?: string;
  teacherId?: string;
  note: string;
  title?: string;
  content?: string;
  type?: string;
  isPrivate?: boolean;
  date?: string; // ISO date
  createdAt?: string;
  updatedAt?: string;
  // Denormalized from relations
  studentName?: string;
  studentNameAr?: string;
  studentCode?: string;
  teacherName?: string;
  teacherNameAr?: string;
  teacher?: {
    id: string;
    fullName?: string;
    nameAr?: string | null;
  };
  studentClassName?: string;
}

export interface TeacherNotesListResponse {
  data: TeacherNoteEntity[];
  total: number;
  page: number;
  limit: number;
}

export interface TeacherNoteStatsEntity {
  totalNotes: number;
  privateNotes: number;
  publicNotes: number;
  notesByTeacher: { teacherId: string; teacherName: string; count: number }[];
  recentNotes: TeacherNoteEntity[];
  notesByMonth: Record<string, number>; // e.g. "2024-11" → 15
}

// ─── DTOs ──────────────────────────────────────────────────────────────────

export interface CreateTeacherNoteDto {
  studentId: string;
  teacherId: string;
  note: string;
  isPrivate?: boolean;
  date?: string;
}

export interface UpdateTeacherNoteDto {
  studentId?: string;
  teacherId?: string;
  note?: string;
  isPrivate?: boolean;
  date?: string;
}

export interface QueryTeacherNotesDto {
  page?: number;
  limit?: number;
  studentId?: string;
  teacherId?: string;
  isPrivate?: boolean;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  sortBy?: 'date' | 'createdAt' | 'studentName';
  sortOrder?: 'asc' | 'desc';
}
