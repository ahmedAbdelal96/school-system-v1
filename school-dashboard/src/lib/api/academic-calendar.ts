/**
 * Academic Calendar API Client
 * Endpoints from nestjs-school-api-v1/src/modules/academic-calendar/academic-calendar.controller.ts
 */

import httpClient from './http-client';
import type {
  AcademicCalendarEvent,
  CreateCalendarEventDto,
  UpdateCalendarEventDto,
  CalendarEventQueryDto,
  CalendarEventListResponse
} from '@/types/academic-calendar';

const BASE_URL = '/academic-calendar';

export const academicCalendarApi = {
  // GET all with pagination and filters
  getAll: (params?: CalendarEventQueryDto) =>
    httpClient.get<CalendarEventListResponse>(BASE_URL, { params }),

  // GET by ID
  getById: (id: string) =>
    httpClient.get<AcademicCalendarEvent>(`${BASE_URL}/${id}`),

  // POST create
  create: (data: CreateCalendarEventDto) =>
    httpClient.post<AcademicCalendarEvent>(BASE_URL, data),

  // PATCH update
  update: (id: string, data: UpdateCalendarEventDto) =>
    httpClient.patch<AcademicCalendarEvent>(`${BASE_URL}/${id}`, data),

  // DELETE
  delete: (id: string) =>
    httpClient.delete(`${BASE_URL}/${id}`),
};
