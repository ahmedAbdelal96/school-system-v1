import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { schoolSetupApi, SchoolSetupStep } from '../school-setup';

export const schoolSetupKeys = { all: ['school-setup'] as const, detail: (id: string) => ['school-setup', id] as const };

export function useSchoolSetup(schoolId?: string) {
  return useQuery({
    queryKey: schoolSetupKeys.detail(schoolId || ''),
    queryFn: () => schoolSetupApi.get(schoolId as string).then((response) => response.data),
    enabled: Boolean(schoolId),
  });
}

export function useSaveSchoolSetup(schoolId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ step, data }: { step: SchoolSetupStep; data: Record<string, unknown> }) => schoolSetupApi.save(schoolId, step, data),
    onSuccess: (response) => {
      queryClient.setQueryData(schoolSetupKeys.detail(schoolId), response.data);
      toast.success('Setup saved');
    },
    onError: (error: any) => toast.error(error.response?.data?.message || 'Could not save setup'),
  });
}

export function useCompleteSchoolSetup(schoolId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => schoolSetupApi.complete(schoolId),
    onSuccess: (response) => {
      queryClient.setQueryData(schoolSetupKeys.detail(schoolId), response.data);
      toast.success('School setup is complete');
    },
    onError: (error: any) => toast.error(error.response?.data?.message || 'Complete the required setup first'),
  });
}
