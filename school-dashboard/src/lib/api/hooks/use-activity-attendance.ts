import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { activitiesApi } from '../activities';
import { MarkActivityAttendanceDto, ActivityAttendanceQueryDto } from '@/types/activities';

// Query Keys
export const activityAttendanceKeys = {
  all: ['activity-attendance'] as const,
  lists: () => [...activityAttendanceKeys.all, 'list'] as const,
  list: (filters: ActivityAttendanceQueryDto) => [...activityAttendanceKeys.lists(), filters] as const,
  session: (activityId: string, date: string) => [...activityAttendanceKeys.all, 'session', activityId, date] as const,
  stats: (activityId: string) => [...activityAttendanceKeys.all, 'stats', activityId] as const,
};

/**
 * Paginated list of all activity attendance records (admin view)
 */
export function useActivityAttendanceList(params?: ActivityAttendanceQueryDto) {
  return useQuery({
    queryKey: activityAttendanceKeys.list(params || {}),
    queryFn: () => activitiesApi.getAllAttendance(params).then((res) => res.data),
  });
}

/**
 * Session-level hook used by AttendanceTab (unchanged behavior)
 */
export function useActivityAttendance(activityId: string, date?: string) {
  const queryClient = useQueryClient();

  const attendanceQuery = useQuery({
    queryKey: activityAttendanceKeys.session(activityId, date || ''),
    queryFn: () => activitiesApi.getAttendanceByDate(activityId, date!),
    enabled: !!activityId && !!date,
  });

  const statsQuery = useQuery({
    queryKey: activityAttendanceKeys.stats(activityId),
    queryFn: () => activitiesApi.getActivityStats(activityId),
    enabled: !!activityId,
  });

  const markSessionMutation = useMutation({
    mutationFn: (data: MarkActivityAttendanceDto) => activitiesApi.markSessionAttendance(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: activityAttendanceKeys.session(activityId, '') });
      queryClient.invalidateQueries({ queryKey: activityAttendanceKeys.stats(activityId) });
      queryClient.invalidateQueries({ queryKey: activityAttendanceKeys.lists() });
    },
  });

  return {
    attendance: attendanceQuery.data,
    isLoadingAttendance: attendanceQuery.isLoading,
    stats: statsQuery.data,
    isLoadingStats: statsQuery.isLoading,
    markSession: markSessionMutation,
  };
}
