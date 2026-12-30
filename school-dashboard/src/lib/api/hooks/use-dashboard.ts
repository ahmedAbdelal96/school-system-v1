/**
 * Dashboard Hooks
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { dashboardApi } from '../dashboard';
import type {
  CreateAcademicCalendarDto,
  UpdateAcademicCalendarDto,
  QueryAcademicCalendarDto,
} from '@/types/dashboard';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import { AxiosError } from 'axios';
import { useMe } from './use-auth';

// Query Keys
export const dashboardKeys = {
  executive: (authScope?: string) => ['dashboard', 'executive', authScope ?? 'anonymous'] as const,
  today: (authScope?: string) => ['dashboard', 'today', authScope ?? 'anonymous'] as const,
  intelligence: (authScope?: string) => ['dashboard', 'intelligence', authScope ?? 'anonymous'] as const,
  interventions: (scope?: string, params?: Record<string, any>) => ['dashboard', 'interventions', scope, params] as const,
  outcomes: (scope?: string, params?: Record<string, any>) => ['dashboard', 'outcomes', scope, params] as const,
  effectiveness: (scope?: string) => ['dashboard', 'effectiveness', scope] as const,
  stats: (schoolId?: string) => ['dashboard', 'stats', schoolId ?? 'no-school'] as const,
  calendar: {
    all: ['calendar'] as const,
    list: (filters: QueryAcademicCalendarDto) => [...dashboardKeys.calendar.all, 'list', filters] as const,
    stats: (academicYearId?: string) => [...dashboardKeys.calendar.all, 'stats', academicYearId] as const,
    detail: (id: string) => [...dashboardKeys.calendar.all, 'detail', id] as const,
  },
};

// ============================================
// QUERIES
// ============================================

/**
 * Fetch Executive Decision-Making Cockpit for School Owner & Principal
 */
export function useExecutiveDashboard(authScope?: string) {
  return useQuery({
    queryKey: dashboardKeys.executive(authScope),
    queryFn: () => dashboardApi.getExecutiveDashboard().then((res) => res.data),
    enabled: Boolean(authScope),
    staleTime: 60 * 1000, // 1 minute fresh
    refetchOnWindowFocus: true,
  });
}

/**
 * Fetch Centralized Operational Intelligence & Risk Engine Queue
 */
export function useOperationalIntelligence(authScope?: string) {
  return useQuery({
    queryKey: dashboardKeys.intelligence(authScope),
    queryFn: () => dashboardApi.getOperationalIntelligence().then((res) => res.data),
    enabled: Boolean(authScope),
    staleTime: 60 * 1000, // 1 minute fresh
    refetchOnWindowFocus: true,
  });
}


/**
 * "School day" overview (GET /dashboard/today). The backend nulls the
 * sections the caller's role may not see, so one hook serves the admin
 * dashboard and every role home.
 */
export function useDashboardToday() {
  const user = useMe().data?.user;
  const authScope = user
    ? `${user.id}:${user.schoolId ?? 'global'}:${(user.roles ?? []).slice().sort().join(',')}:${(user.permissions ?? []).slice().sort().join(',')}`
    : undefined;
  return useQuery({
    queryKey: dashboardKeys.today(authScope),
    queryFn: () =>
      dashboardApi.getToday().then((res) => {
        const payload = res.data as { data?: unknown } | unknown;
        return ((payload as { data?: unknown })?.data ?? payload) as import('@/types/school-day').DashboardToday;
      }),
    enabled: Boolean(authScope),
    staleTime: 60 * 1000,
    refetchOnWindowFocus: true,
  });
}

function useInterventionScope() {
  const user = useMe().data?.user;
  return user ? `${user.id}:${user.schoolId ?? 'global'}:${(user.roles ?? []).slice().sort().join(',')}:${(user.permissions ?? []).slice().sort().join(',')}` : undefined;
}

export function useInterventionActions(params?: { domain?: string; status?: string; priority?: string }) {
  const scope = useInterventionScope();
  return useQuery({
    queryKey: dashboardKeys.interventions(scope, params),
    queryFn: () => dashboardApi.getInterventionActions(params).then((res) => res.data),
    enabled: Boolean(scope),
    staleTime: 30 * 1000,
    refetchOnWindowFocus: true,
  });
}

export function useInterventionOutcomes(params?: { domain?: string; classification?: string; role?: string }) {
  const scope = useInterventionScope();
  return useQuery({
    queryKey: dashboardKeys.outcomes(scope, params),
    queryFn: () => dashboardApi.getInterventionOutcomes(params).then((res) => res.data),
    enabled: Boolean(scope),
    staleTime: 60 * 1000,
  });
}

export function useInterventionEffectiveness() {
  const scope = useInterventionScope();
  return useQuery({
    queryKey: dashboardKeys.effectiveness(scope),
    queryFn: () => dashboardApi.getInterventionEffectiveness().then((res) => res.data),
    enabled: Boolean(scope),
    staleTime: 60 * 1000,
  });
}

export function useSchoolStats(schoolId?: string) {
  return useQuery({
    queryKey: dashboardKeys.stats(schoolId),
    queryFn: () => dashboardApi.getSchoolStats(schoolId as string).then((res) => res.data),
    enabled: !!schoolId,
    retry: (failureCount, error) => {
      const status = (error as AxiosError)?.response?.status;
      if (status === 404) return false;
      return failureCount < 1;
    },
  });
}

export function useCalendarEvents(filters: QueryAcademicCalendarDto = {}) {
  return useQuery({
    queryKey: dashboardKeys.calendar.list(filters),
    queryFn: () => dashboardApi.getCalendarEvents(filters).then((res) => res.data),
  });
}

export function useCalendarStats(academicYearId?: string) {
  return useQuery({
    queryKey: dashboardKeys.calendar.stats(academicYearId),
    queryFn: () => dashboardApi.getCalendarStats(academicYearId).then((res) => res.data),
  });
}

// ============================================
// MUTATIONS
// ============================================

export function useRecordInterventionOutcome() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: import('@/types/intervention-outcome').RecordInterventionOutcomeDto;
    }) => dashboardApi.recordInterventionOutcome(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Intervention outcome evaluated & recorded');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to record intervention outcome');
    },
  });
}

export function useCompleteIntervention() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, resolutionNotes }: { id: string; resolutionNotes?: string }) =>
      dashboardApi.completeInterventionAction(id, resolutionNotes || 'Resolved via Executive Action Center'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Intervention action completed successfully');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to complete intervention action');
    },
  });
}

export function useAssignIntervention() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      assignedToUserId,
      assignedToName,
      assignedRole,
    }: {
      id: string;
      assignedToUserId: string;
      assignedToName?: string;
      assignedRole?: string;
    }) => dashboardApi.assignInterventionAction(id, assignedToUserId, assignedToName, assignedRole),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Intervention assigned successfully');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to assign intervention action');
    },
  });
}

export function useEscalateIntervention() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      escalationReason,
      targetRole,
    }: {
      id: string;
      escalationReason: string;
      targetRole?: string;
    }) => dashboardApi.escalateInterventionAction(id, escalationReason, targetRole),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.warning('Intervention escalated to leadership');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to escalate intervention');
    },
  });
}

export function useCreateCalendarEvent() {
  const queryClient = useQueryClient();
  const t = useTranslations('calendar');

  return useMutation({
    mutationFn: (data: CreateAcademicCalendarDto) => dashboardApi.createEvent(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: dashboardKeys.calendar.all });
      toast.success(t('eventCreated'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('errorCreatingEvent'));
    },
  });
}

export function useUpdateCalendarEvent() {
  const queryClient = useQueryClient();
  const t = useTranslations('calendar');

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateAcademicCalendarDto }) =>
      dashboardApi.updateEvent(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: dashboardKeys.calendar.all });
      toast.success(t('eventUpdated'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('errorUpdatingEvent'));
    },
  });
}

export function useDeleteCalendarEvent() {
  const queryClient = useQueryClient();
  const t = useTranslations('calendar');

  return useMutation({
    mutationFn: (id: string) => dashboardApi.deleteEvent(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: dashboardKeys.calendar.all });
      toast.success(t('eventDeleted'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('errorDeletingEvent'));
    },
  });
}
