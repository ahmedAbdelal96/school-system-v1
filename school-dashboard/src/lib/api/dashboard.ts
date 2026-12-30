/**
 * Dashboard API Client
 * Endpoints for Executive Dashboard, Schools (Stats) and Academic Calendar
 */

import httpClient from './http-client';
import type {
  AcademicCalendarEvent,
  CalendarStats,
  CreateAcademicCalendarDto,
  UpdateAcademicCalendarDto,
  QueryAcademicCalendarDto,
  DashboardStats,
  ExecutiveDashboardData,
} from '@/types/dashboard';
import type { OperationalIntelligenceResponse, InterventionTask } from '@/types/operational-intelligence';
import type { DashboardToday } from '@/types/school-day';

const DASHBOARD_URL = '/dashboard';
const SCHOOLS_URL = '/schools';
const CALENDAR_URL = '/academic-calendar';

export const dashboardApi = {
  // ============================================
  // Executive Dashboard & Operational Intelligence
  // ============================================

  getExecutiveDashboard: () =>
    httpClient.get<ExecutiveDashboardData>(`${DASHBOARD_URL}/executive`),

  /** "School day" overview; sections the role may not see come back null. */
  getToday: () =>
    httpClient.get<{ success: boolean; data: DashboardToday } | DashboardToday>(`${DASHBOARD_URL}/today`),

  getOperationalIntelligence: () =>
    httpClient.get<OperationalIntelligenceResponse>(`${DASHBOARD_URL}/intelligence`),

  getInterventionActions: (params?: { domain?: string; status?: string; priority?: string }) =>
    httpClient.get<InterventionTask[]>(`/intelligence/actions`, { params }),

  completeInterventionAction: (id: string, resolutionNotes: string) =>
    httpClient.post<InterventionTask>(`/intelligence/actions/${id}/complete`, { resolutionNotes }),

  assignInterventionAction: (id: string, assignedToUserId: string, assignedToName?: string, assignedRole?: string) =>
    httpClient.post<InterventionTask>(`/intelligence/actions/${id}/assign`, {
      assignedToUserId,
      assignedToName,
      assignedRole,
    }),

  escalateInterventionAction: (id: string, escalationReason: string, targetRole?: string) =>
    httpClient.post<InterventionTask>(`/intelligence/actions/${id}/escalate`, {
      escalationReason,
      targetRole,
    }),

  // ============================================
  // Intervention Outcome & Continuous Learning
  // ============================================

  getInterventionOutcomes: (params?: { domain?: string; classification?: string; role?: string }) =>
    httpClient.get<import('@/types/intervention-outcome').InterventionOutcome[]>(
      `/intelligence/interventions/outcomes`,
      { params },
    ),

  getInterventionEffectiveness: () =>
    httpClient.get<import('@/types/intervention-outcome').EffectivenessOverview>(
      `/intelligence/interventions/effectiveness`,
    ),

  recordInterventionOutcome: (
    id: string,
    data: import('@/types/intervention-outcome').RecordInterventionOutcomeDto,
  ) =>
    httpClient.post<import('@/types/intervention-outcome').InterventionOutcome>(
      `/intelligence/interventions/${id}/outcome`,
      data,
    ),

  getLearningDataset: () =>
    httpClient.get<import('@/types/intervention-outcome').LearningDatasetRecord[]>(
      `/intelligence/interventions/learning-dataset`,
    ),


  // ============================================
  // Dashboard / School Stats (Legacy)
  // ============================================
  
  getSchoolStats: (schoolId: string) =>
    httpClient.get<DashboardStats>(`${SCHOOLS_URL}/${schoolId}/stats`),

  // ============================================
  // Academic Calendar
  // ============================================

  getCalendarEvents: (params?: QueryAcademicCalendarDto) =>
    httpClient.get<{ data: AcademicCalendarEvent[]; total: number }>(CALENDAR_URL, { params }),

  getCalendarStats: (academicYearId?: string) =>
    httpClient.get<CalendarStats>(`${CALENDAR_URL}/stats/overview`, { params: { academicYearId } }),

  createEvent: (data: CreateAcademicCalendarDto) =>
    httpClient.post<AcademicCalendarEvent>(CALENDAR_URL, data),

  updateEvent: (id: string, data: UpdateAcademicCalendarDto) =>
    httpClient.patch<AcademicCalendarEvent>(`${CALENDAR_URL}/${id}`, data),

  deleteEvent: (id: string) =>
    httpClient.delete(`${CALENDAR_URL}/${id}`),
    
  getEvent: (id: string) =>
    httpClient.get<AcademicCalendarEvent>(`${CALENDAR_URL}/${id}`),
};
