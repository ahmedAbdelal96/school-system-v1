/**
 * Attendance API Client
 * Endpoints from nestjs-school-api-v1/src/modules/attendance/attendance.controller.ts
 */

import httpClient from './http-client';
import type {
  AttendanceEntity,
  AttendanceListResponse,
  AttendanceQueryDto,
  BulkCheckInDto,
  CheckInDto,
  UpdateAttendanceDto,
  CheckInResponse,
} from '@/types/attendance';

const BASE_URL = '/attendance';

export const attendanceApi = {
  // GET all with pagination and filters
  getAll: (params?: AttendanceQueryDto) =>
    httpClient.get<AttendanceListResponse>(BASE_URL, { params }),

  // GET by ID
  getById: (id: string) =>
    httpClient.get<{ success: boolean; data: AttendanceEntity }>(`${BASE_URL}/${id}`),

  // POST check-in (manual attendance recording)
  checkIn: (data: CheckInDto) =>
    httpClient.post<CheckInResponse>(`${BASE_URL}/check-in`, data),

  // POST bulk check-in (class roster marking)
  bulkCheckIn: (data: BulkCheckInDto) =>
    httpClient.post<{ success: boolean; data: AttendanceEntity[] }>(`${BASE_URL}/bulk/check-in`, data),

  // GET active sessions (currently checked-in students)
  getActiveSessions: (params?: { schoolId?: string }) =>
    httpClient.get<{ data: AttendanceEntity[] }>(`${BASE_URL}/active`, { params }),

  // PATCH update
  update: (id: string, data: UpdateAttendanceDto) =>
    httpClient.patch<{ success: boolean; data: AttendanceEntity }>(`${BASE_URL}/${id}`, data),

  // DELETE (soft delete)
  delete: (id: string) =>
    httpClient.delete(`${BASE_URL}/${id}`),

  // RESTORE
  restore: (id: string) =>
    httpClient.post<{ success: boolean; data: AttendanceEntity }>(`${BASE_URL}/${id}/restore`),
};
