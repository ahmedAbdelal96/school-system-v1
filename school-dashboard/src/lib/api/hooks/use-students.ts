/**
 * Students React Query Hooks
 */

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { studentsApi } from '../students';
import { fetchAllStudents } from '../entity-lookups';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import type {
  StudentQueryDto,
  UpdateStudentDto,
  StudentTimelineQueryParams,
} from '@/types/students';

interface MutationToastOptions {
  suppressSuccessToast?: boolean;
  suppressErrorToast?: boolean;
}

// Query Keys - Centralized for cache management
export const studentsKeys = {
  all: ['students'] as const,
  lists: () => [...studentsKeys.all, 'list'] as const,
  list: (filters: StudentQueryDto) => [...studentsKeys.lists(), filters] as const,
  details: () => [...studentsKeys.all, 'detail'] as const,
  detail: (id: string) => [...studentsKeys.details(), id] as const,
  stats: (id: string) => [...studentsKeys.details(), id, 'stats'] as const,
  intelligence: (id: string) => [...studentsKeys.details(), id, 'intelligence'] as const,
  timeline: (id: string, params?: StudentTimelineQueryParams) =>
    [...studentsKeys.details(), id, 'timeline', params] as const,
  profile360: (id: string, academicYearId?: string) =>
    [...studentsKeys.details(), id, 'profile360', academicYearId ?? 'all'] as const,
  timelineV2: (id: string, domain?: string, academicYearId?: string) =>
    [...studentsKeys.details(), id, 'timeline-v2', domain ?? 'all', academicYearId ?? 'all'] as const,
};

function unwrap<T>(payload: { data?: T } | T): T {
  return ((payload as { data?: T })?.data ?? payload) as T;
}

// ============================================================================
// QUERIES
// ============================================================================

/**
 * Fetch paginated list with filters
 */
export function useStudentList(params?: StudentQueryDto, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: studentsKeys.list(params || {}),
    queryFn: () => studentsApi.getAll(params).then((res) => res.data),
    enabled: options?.enabled ?? true,
  });
}

/** All students matching a scoped filter (every page), e.g. a class roster. */
export function useAllStudents(
  params?: { classId?: string },
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: [...studentsKeys.lists(), 'all-pages', params ?? {}] as const,
    queryFn: async () => {
      const data = await fetchAllStudents(params);
      return { data, total: data.length };
    },
    enabled: options?.enabled ?? true,
  });
}

// Backward-compatible alias used by older pages.
export function useStudentsList(params?: StudentQueryDto) {
  return useStudentList(params);
}

/**
 * Fetch single item by ID
 */
export function useStudent(id: string) {
  return useQuery({
    queryKey: studentsKeys.detail(id),
    queryFn: () => studentsApi.getById(id).then((res) => res.data.data),
    enabled: !!id,
  });
}

/**
 * Fetch Student 360 intelligence radar, alerts, siblings, financial standing
 */
export function useStudentIntelligence(id: string) {
  return useQuery({
    queryKey: studentsKeys.intelligence(id),
    queryFn: () => studentsApi.getIntelligence(id).then((res) => res.data.data),
    enabled: !!id,
    staleTime: 60 * 1000, // 1 minute fresh
  });
}

/**
 * Fetch chronological activity timeline stream
 */
export function useStudentTimeline(id: string, params?: StudentTimelineQueryParams) {
  return useQuery({
    queryKey: studentsKeys.timeline(id, params),
    queryFn: () => studentsApi.getTimeline(id, params).then((res) => res.data.data),
    enabled: !!id,
  });
}

/**
 * Student file from day one: header facts, overview cards, open alerts and
 * the permanent health profile. Omit academicYearId for the whole history.
 */
export function useStudentProfile360(id: string, academicYearId?: string) {
  return useQuery({
    queryKey: studentsKeys.profile360(id, academicYearId),
    queryFn: () =>
      studentsApi
        .getProfile360(id, academicYearId)
        .then((res) => unwrap<import('@/types/student-profile').StudentProfile360>(res.data)),
    enabled: !!id,
    staleTime: 60 * 1000,
  });
}

/**
 * Cursor-paged timeline across every domain, back to the student's first
 * day. "Load more" follows nextCursor until it comes back null.
 */
export function useStudentTimelineV2(
  id: string,
  params?: { domain?: string; academicYearId?: string },
) {
  return useInfiniteQuery({
    queryKey: studentsKeys.timelineV2(id, params?.domain, params?.academicYearId),
    queryFn: ({ pageParam }) =>
      studentsApi
        .getTimelineV2(id, {
          cursor: pageParam || undefined,
          limit: 50,
          domain: params?.domain,
          academicYearId: params?.academicYearId,
        })
        .then((res) => unwrap<import('@/types/student-profile').StudentTimelineV2Page>(res.data)),
    initialPageParam: '' as string,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: !!id,
    staleTime: 60 * 1000,
  });
}

/** Save the permanent health profile, then refresh every profile360 scope. */
export function useUpdateStudentHealthProfile(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: import('@/types/student-profile').UpdateStudentHealthProfileDto) =>
      studentsApi.updateHealthProfile(id, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [...studentsKeys.details(), id, 'profile360'],
      });
    },
  });
}

// ============================================================================
// MUTATIONS
// ============================================================================

/**
 * Update existing student
 */
export function useUpdateStudent(options: MutationToastOptions = {}) {
  const queryClient = useQueryClient();
  const t = useTranslations('students');

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateStudentDto }) =>
      studentsApi.update(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: studentsKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: studentsKeys.intelligence(variables.id) });
      queryClient.invalidateQueries({ queryKey: studentsKeys.lists() });
      if (!options.suppressSuccessToast) {
        toast.success(t('messages.updateSuccess'));
      }
    },
    onError: (error: any) => {
      if (!options.suppressErrorToast) {
        toast.error(error.response?.data?.message || t('messages.updateError'));
      }
    },
  });
}

/**
 * Delete student
 */
export function useDeleteStudent() {
  const queryClient = useQueryClient();
  const t = useTranslations('students');

  return useMutation({
    mutationFn: (id: string) => studentsApi.delete(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: studentsKeys.lists() });
      toast.success(t('messages.deleteSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.deleteError'));
    },
  });
}
