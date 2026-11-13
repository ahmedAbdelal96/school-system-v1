/**
 * Timetables API Client
 */

import httpClient from './http-client';
import type {
  TimetableEntity,
  CreateTimetableDto,
  UpdateTimetableDto,
  QueryTimetablesDto,
  PaginatedTimetablesResponse,
  ConflictCheckDto,
  ConflictCheckResponse,
  BulkCreateTimetableDto,
  BulkCreateResponse,
  FreeSlotResponse,
} from '@/types/timetable';

const BASE_URL = '/timetables';

export const timetablesApi = {
  // CRUD
  getAll: (params?: QueryTimetablesDto) =>
    httpClient.get<PaginatedTimetablesResponse>(BASE_URL, { params }),

  getById: (id: string) =>
    httpClient.get<TimetableEntity>(`${BASE_URL}/${id}`),

  create: (data: CreateTimetableDto) =>
    httpClient.post<TimetableEntity>(BASE_URL, data),

  update: (id: string, data: UpdateTimetableDto) =>
    httpClient.patch<TimetableEntity>(`${BASE_URL}/${id}`, data),

  delete: (id: string) =>
    httpClient.delete(`${BASE_URL}/${id}`),

  // Weekly Views
  getClassWeekly: (classId: string, academicYearId?: string, termId?: string) =>
    httpClient.get<TimetableEntity[]>(`${BASE_URL}/class/${classId}/week`, {
      params: { academicYearId, termId },
    }),

  getTeacherWeekly: (teacherId: string, academicYearId?: string, termId?: string) =>
    httpClient.get<TimetableEntity[]>(`${BASE_URL}/teacher/${teacherId}/week`, {
      params: { academicYearId, termId },
    }),

  getRoomWeekly: (schoolId: string, location: string, academicYearId?: string, termId?: string) =>
    httpClient.get<TimetableEntity[]>(`${BASE_URL}/room/${schoolId}/${location}`, {
      params: { academicYearId, termId },
    }),

  getFullSchool: (schoolId: string, academicYearId?: string, termId?: string) =>
    httpClient.get<TimetableEntity[]>(`${BASE_URL}/school/${schoolId}/full`, {
      params: { academicYearId, termId },
    }),

  // Conflict Check
  checkConflicts: (data: ConflictCheckDto) =>
    httpClient.post<ConflictCheckResponse>(`${BASE_URL}/check-conflicts`, data),

  // Bulk
  bulkCreate: (data: BulkCreateTimetableDto) =>
    httpClient.post<BulkCreateResponse>(`${BASE_URL}/bulk`, data),

  // Free Slots
  getTeacherFreeSlots: (teacherId: string, dayOfWeek: string, schoolId: string, academicYearId?: string, termId?: string) =>
    httpClient.get<FreeSlotResponse[]>(`${BASE_URL}/free-slots/teacher/${teacherId}`, {
      params: { dayOfWeek, schoolId, academicYearId, termId },
    }),

  getRoomFreeSlots: (location: string, dayOfWeek: string, schoolId: string, academicYearId?: string, termId?: string) =>
    httpClient.get<FreeSlotResponse[]>(`${BASE_URL}/free-slots/room`, {
      params: { location, dayOfWeek, schoolId, academicYearId, termId },
    }),

  // Substitution
  assignSubstitute: (id: string, teacherId: string, reason?: string) =>
    httpClient.post(`${BASE_URL}/${id}/substitute`, { teacherId, reason }),

  revertSubstitution: (id: string) =>
    httpClient.post(`${BASE_URL}/${id}/revert-substitution`, {}),

  // Management
  clearClassTimetable: (classId: string, schoolId: string) =>
    httpClient.delete(`${BASE_URL}/class/${classId}/clear`, {
      params: { schoolId },
    }),
};
