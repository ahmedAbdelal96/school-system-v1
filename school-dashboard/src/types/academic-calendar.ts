/**
 * Academic Calendar Types
 * Based on backend DTOs from nestjs-school-api-v1/src/modules/academic-calendar/dto/
 */

import { CalendarEventType } from '@/shared/constants/calendar-event-type.enum';

// Entities
export interface AcademicCalendarEvent {
  id: string;
  schoolId?: string;
  academicYearId?: string;
  eventType: CalendarEventType;
  title: string;
  titleAr?: string;
  description?: string;
  startDate: string; // ISO Date String
  endDate?: string;   // ISO Date String
  isRecurring: boolean;
  recurringRule?: string;
  color?: string;
  createdAt?: string;
  updatedAt?: string;
  
  // Relations
  academicYearName?: string;
  academicYearNameAr?: string;
}

// Request DTOs
export interface CreateCalendarEventDto {
  academicYearId?: string;
  eventType: CalendarEventType;
  title: string;
  titleAr?: string;
  description?: string;
  startDate: string;
  endDate?: string;
  isRecurring: boolean;
  recurringRule?: string;
  color?: string;
}

export interface UpdateCalendarEventDto {
  eventType?: CalendarEventType;
  title?: string;
  titleAr?: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  isRecurring?: boolean;
  recurringRule?: string;
  color?: string;
  academicYearId?: string;
}

// Query DTOs
export interface CalendarEventQueryDto {
  page?: number;
  limit?: number;
  search?: string;
  academicYearId?: string;
  eventType?: CalendarEventType;
  dateFrom?: string;
  dateTo?: string;
  date?: string;
  recurringOnly?: boolean;
  sortBy?: 'startDate' | 'endDate' | 'title' | 'eventType';
  sortOrder?: 'asc' | 'desc';
}

// Responses
export interface CalendarEventListResponse {
  data: AcademicCalendarEvent[];
  total: number;
  page: number;
  limit: number;
}
