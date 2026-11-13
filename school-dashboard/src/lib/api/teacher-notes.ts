/**
 * Teacher Notes API Client
 * Contract: nestjs-school-api-v1/src/modules/teacher-notes
 * Base path: /teacher-notes
 *
 * Roles:
 *   Admin / Teacher — full CRUD, school-scoped
 *   Parent          — GET /teacher-notes/student/:studentId (read-only)
 */

import httpClient from './http-client';
import type {
  TeacherNoteEntity,
  TeacherNotesListResponse,
  TeacherNoteStatsEntity,
  CreateTeacherNoteDto,
  UpdateTeacherNoteDto,
  QueryTeacherNotesDto,
} from '@/types/teacher-notes';

const BASE = '/teacher-notes';

export const teacherNotesApi = {
  /** POST /teacher-notes */
  create: (data: CreateTeacherNoteDto) =>
    httpClient.post<TeacherNoteEntity>(BASE, data),

  /** GET /teacher-notes — paginated list with filters */
  getAll: (params?: QueryTeacherNotesDto) =>
    httpClient.get<TeacherNotesListResponse>(BASE, { params }),

  /** GET /teacher-notes/stats */
  getStats: () =>
    httpClient.get<TeacherNoteStatsEntity>(`${BASE}/stats`),

  /** GET /teacher-notes/student/:studentId — all notes for one student (array, not paginated) */
  getStudentNotes: (studentId: string) =>
    httpClient.get<TeacherNoteEntity[]>(`${BASE}/student/${studentId}`),

  /** GET /teacher-notes/:id */
  getById: (id: string) =>
    httpClient.get<TeacherNoteEntity>(`${BASE}/${id}`),

  /** PATCH /teacher-notes/:id */
  update: (id: string, data: UpdateTeacherNoteDto) =>
    httpClient.patch<TeacherNoteEntity>(`${BASE}/${id}`, data),

  /** DELETE /teacher-notes/:id */
  delete: (id: string) =>
    httpClient.delete<void>(`${BASE}/${id}`),
};
