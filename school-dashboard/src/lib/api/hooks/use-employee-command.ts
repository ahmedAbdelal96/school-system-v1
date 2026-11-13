/**
 * Employee Command Center Hooks
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { employeeCommandApi } from '../employee-command';
import type { CompleteEmployeeTaskDto, AddEmployeeTaskCommentDto } from '@/types/employee-command';
import { toast } from 'sonner';

export const employeeKeys = {
  all: ['employee'] as const,
  workspace: ['employee', 'workspace'] as const,
  tasks: (filters?: Record<string, any>) => ['employee', 'tasks', filters] as const,
  performance: ['employee', 'performance'] as const,
};

export function useEmployeeWorkspace() {
  return useQuery({
    queryKey: employeeKeys.workspace,
    queryFn: () => employeeCommandApi.getWorkspace().then((res) => res.data),
    staleTime: 30 * 1000,
    refetchOnWindowFocus: true,
  });
}

export function useEmployeeTasks(filters?: { bucket?: string; domain?: string; severity?: string }) {
  return useQuery({
    queryKey: employeeKeys.tasks(filters),
    queryFn: () => employeeCommandApi.getTasks(filters).then((res) => res.data),
    staleTime: 30 * 1000,
  });
}

export function useCompleteEmployeeTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: CompleteEmployeeTaskDto }) =>
      employeeCommandApi.completeTask(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: employeeKeys.all });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Task completed and outcome recorded');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to complete task');
    },
  });
}

export function useAddEmployeeTaskComment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: AddEmployeeTaskCommentDto }) =>
      employeeCommandApi.addComment(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: employeeKeys.all });
      toast.success('Comment added to task');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to add comment');
    },
  });
}
