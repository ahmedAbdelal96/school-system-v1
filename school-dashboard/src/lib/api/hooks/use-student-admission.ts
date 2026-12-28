import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { studentAdmissionsApi } from '../student-admissions';
import type { CreateStudentAdmissionDto } from '@/types/student-admission';

export const studentAdmissionKeys = { all: ['student-admissions'] as const, duplicates: (params: unknown) => ['student-admissions', 'duplicates', params] as const };

export function useStudentAdmissionDuplicates(params: { email?: string; nationalId?: string; admissionNumber?: string }) {
  return useQuery({
    queryKey: studentAdmissionKeys.duplicates(params),
    queryFn: () => studentAdmissionsApi.checkDuplicates(params).then((response) => response.data),
    enabled: Boolean(params.email || params.nationalId || params.admissionNumber),
  });
}

export function useCreateStudentAdmission() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateStudentAdmissionDto) => studentAdmissionsApi.create(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: studentAdmissionKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['students'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-parents'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}
