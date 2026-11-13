import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { gradesApi } from '../grades';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import type {
  GradeQueryDto,
  CreateGradeDto,
  UpdateGradeDto,
  TeacherGradeQueryDto,
  TeacherGradeStatisticsQueryDto,
  TeacherCreateGradeDto,
  TeacherUpdateGradeDto,
} from '@/types/grades';

export const gradesKeys = {
  all: ['grades'] as const,
  lists: () => [...gradesKeys.all, 'list'] as const,
  list: (filters: GradeQueryDto) => [...gradesKeys.lists(), filters] as const,
  details: () => [...gradesKeys.all, 'detail'] as const,
  detail: (id: string) => [...gradesKeys.details(), id] as const,
  teacherLists: () => [...gradesKeys.all, 'teacher', 'list'] as const,
  teacherList: (filters: TeacherGradeQueryDto) =>
    [...gradesKeys.teacherLists(), filters] as const,
  teacherStatistics: (filters: TeacherGradeStatisticsQueryDto) =>
    [...gradesKeys.all, 'teacher', 'statistics', filters] as const,
  teacherDetails: () => [...gradesKeys.all, 'teacher', 'detail'] as const,
  teacherDetail: (id: string) => [...gradesKeys.teacherDetails(), id] as const,
  scales: ['grading-scales'] as const,
};

// --- QUERIES ---

export function useGradesList(
  params?: GradeQueryDto,
  options?: {
    enabled?: boolean;
  },
) {
  return useQuery({
    queryKey: gradesKeys.list(params || {}),
    queryFn: () => gradesApi.getAll(params).then((res) => res.data),
    enabled: options?.enabled ?? true,
  });
}

export function useGradeDetails(id: string) {
  return useQuery({
    queryKey: gradesKeys.detail(id),
    queryFn: () => gradesApi.getById(id),
    enabled: !!id,
  });
}

export function useTeacherGradesList(
  params?: TeacherGradeQueryDto,
  options?: {
    enabled?: boolean;
  },
) {
  return useQuery({
    queryKey: gradesKeys.teacherList(params || {}),
    queryFn: () => gradesApi.getTeacherGrades(params).then((res) => res.data),
    enabled: options?.enabled ?? true,
  });
}

export function useTeacherGradeStatistics(
  params?: TeacherGradeStatisticsQueryDto,
  options?: {
    enabled?: boolean;
  },
) {
  return useQuery({
    queryKey: gradesKeys.teacherStatistics(params || {}),
    queryFn: () => gradesApi.getTeacherGradeStatistics(params).then((res) => res.data.data),
    enabled: options?.enabled ?? true,
  });
}

export function useTeacherGrade(id: string) {
  return useQuery({
    queryKey: gradesKeys.teacherDetail(id),
    queryFn: () => gradesApi.getTeacherGradeById(id).then((res) => res.data),
    enabled: !!id,
  });
}

export function useGradingScales() {
  return useQuery({
    queryKey: gradesKeys.scales,
    queryFn: () => gradesApi.getScales(),
  });
}

export function useGradingScaleDetails(id: string) {
  return useQuery({
    queryKey: [...gradesKeys.scales, id],
    queryFn: () => gradesApi.getScaleById(id),
    enabled: !!id,
  });
}

// --- MUTATIONS ---

export function useCreateGrade() {
  const queryClient = useQueryClient();
  const t = useTranslations('common');

  return useMutation({
    mutationFn: (data: CreateGradeDto) => gradesApi.create(data),
    onSuccess: () => {
      toast.success(t('success.created'));
      queryClient.invalidateQueries({ queryKey: gradesKeys.lists() });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('errors.generic'));
    },
  });
}

export function useCreateTeacherGrade() {
  const queryClient = useQueryClient();
  const t = useTranslations('common');

  return useMutation({
    mutationFn: (data: TeacherCreateGradeDto) => gradesApi.createTeacherGrade(data),
    onSuccess: () => {
      toast.success(t('success.created'));
      queryClient.invalidateQueries({ queryKey: gradesKeys.teacherLists() });
      queryClient.invalidateQueries({ queryKey: gradesKeys.all });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('errors.generic'));
    },
  });
}

export function useBulkCreateTeacherGrades() {
  const queryClient = useQueryClient();
  const t = useTranslations('common');

  return useMutation({
    mutationFn: (data: TeacherCreateGradeDto[]) => gradesApi.bulkCreateTeacherGrades(data),
    onSuccess: (response) => {
      const payload = response?.data;
      if (payload?.failed && payload.failed > 0) {
        toast.error(payload.errors?.[0]?.error || t('errors.generic'));
        return;
      }
      toast.success(t('success.created'));
      queryClient.invalidateQueries({ queryKey: gradesKeys.teacherLists() });
      queryClient.invalidateQueries({ queryKey: gradesKeys.all });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('errors.generic'));
    },
  });
}

export function useUpdateGrade() {
  const queryClient = useQueryClient();
  const t = useTranslations('common');

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateGradeDto }) =>
      gradesApi.update(id, data),
    onSuccess: (data: any) => {
      toast.success(t('success.updated'));
      queryClient.invalidateQueries({ queryKey: gradesKeys.lists() });
      const gradeId = data?.data?.id ?? data?.id;
      if (gradeId) {
        queryClient.invalidateQueries({ queryKey: gradesKeys.detail(gradeId) });
      }
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('errors.generic'));
    },
  });
}

export function useUpdateTeacherGrade() {
  const queryClient = useQueryClient();
  const t = useTranslations('common');

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: TeacherUpdateGradeDto }) =>
      gradesApi.updateTeacherGrade(id, data),
    onSuccess: (data: any) => {
      toast.success(t('success.updated'));
      queryClient.invalidateQueries({ queryKey: gradesKeys.teacherLists() });
      queryClient.invalidateQueries({ queryKey: gradesKeys.all });
      const gradeId = data?.data?.id ?? data?.id;
      if (gradeId) {
        queryClient.invalidateQueries({ queryKey: gradesKeys.teacherDetail(gradeId) });
      }
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('errors.generic'));
    },
  });
}

export function useDeleteGrade() {
  const queryClient = useQueryClient();
  const t = useTranslations('common');

  return useMutation({
    mutationFn: (id: string) => gradesApi.delete(id),
    onSuccess: () => {
      toast.success(t('success.deleted'));
      queryClient.invalidateQueries({ queryKey: gradesKeys.lists() });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('errors.generic'));
    },
  });
}

export function useBulkCreateGrades() {
  const queryClient = useQueryClient();
  const t = useTranslations('common');

  return useMutation({
    mutationFn: (data: CreateGradeDto[]) => gradesApi.bulkCreate(data),
    onSuccess: () => {
      toast.success(t('success.created'));
      queryClient.invalidateQueries({ queryKey: gradesKeys.lists() });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('errors.generic'));
    },
  });
}

// --- STATISTICS & REPORTS ---

export function useGradeStatistics(params?: {
  classId?: string;
  subjectId?: string;
  academicYearId?: string;
}) {
  return useQuery({
    queryKey: [...gradesKeys.all, 'statistics', params || {}],
    queryFn: () => gradesApi.getStatistics(params).then((res) => res.data.data),
  });
}

export function useStudentAggregation(studentId: string, academicYearId?: string) {
  return useQuery({
    queryKey: [...gradesKeys.all, 'student-aggregation', studentId, academicYearId],
    queryFn: () => gradesApi.getStudentAggregation(studentId, academicYearId),
    enabled: !!studentId,
  });
}

export function useClassAggregation(
  classId: string,
  subjectId?: string,
  academicYearId?: string,
) {
  return useQuery({
    queryKey: [...gradesKeys.all, 'class-aggregation', classId, subjectId, academicYearId],
    queryFn: () => gradesApi.getClassAggregation(classId, subjectId, academicYearId),
    enabled: !!classId,
  });
}

export function useStudentTranscript(studentId: string, academicYearId: string) {
  return useQuery({
    queryKey: [...gradesKeys.all, 'transcript', studentId, academicYearId],
    queryFn: () => gradesApi.generateTranscript(studentId, academicYearId),
    enabled: !!studentId && !!academicYearId,
  });
}
