/**
 * React Query hooks for grade curriculum + teaching-assignment matrix.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { curriculumApi, teachingAssignmentsApi } from '../curriculum';
import type { CopyCurriculumPayload, SaveCurriculumPayload } from '@/types/curriculum';

export const curriculumKeys = {
  all: ['curriculum'] as const,
  grade: (academicYearId: string, gradeLevelId: string) =>
    [...curriculumKeys.all, academicYearId, gradeLevelId] as const,
  matrix: (academicYearId: string, gradeLevelId: string) =>
    ['teaching-assignments', 'matrix', academicYearId, gradeLevelId] as const,
  completeness: (academicYearId: string, gradeLevelId: string, classIds: string[]) =>
    [
      'teaching-assignments',
      'completeness',
      academicYearId,
      gradeLevelId,
      classIds.join(','),
    ] as const,
};

export function useGradeCurriculum(academicYearId: string, gradeLevelId: string) {
  return useQuery({
    queryKey: curriculumKeys.grade(academicYearId, gradeLevelId),
    queryFn: () => curriculumApi.get(academicYearId, gradeLevelId),
    enabled: Boolean(academicYearId && gradeLevelId),
  });
}

export function useSaveCurriculum() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: SaveCurriculumPayload) => curriculumApi.save(payload),
    onSuccess: (saved) => {
      queryClient.setQueryData(
        curriculumKeys.grade(saved.academicYearId, saved.gradeLevelId),
        saved,
      );
      // Matrix subjects/periods come from the curriculum: refresh them.
      queryClient.invalidateQueries({ queryKey: ['teaching-assignments'] });
    },
  });
}

export function useCopyCurriculumPreview() {
  return useMutation({
    mutationFn: (payload: CopyCurriculumPayload) => curriculumApi.copyPreview(payload),
  });
}

export function useCopyCurriculum() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CopyCurriculumPayload) => curriculumApi.copy(payload),
    onSuccess: ({ curriculum }) => {
      queryClient.setQueryData(
        curriculumKeys.grade(curriculum.academicYearId, curriculum.gradeLevelId),
        curriculum,
      );
      queryClient.invalidateQueries({ queryKey: ['teaching-assignments'] });
    },
  });
}

export function useAssignmentMatrix(academicYearId: string, gradeLevelId: string) {
  return useQuery({
    queryKey: curriculumKeys.matrix(academicYearId, gradeLevelId),
    queryFn: () => teachingAssignmentsApi.getMatrix(academicYearId, gradeLevelId),
    enabled: Boolean(academicYearId && gradeLevelId),
  });
}

export function useSaveAssignmentMatrix() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: {
      academicYearId: string;
      gradeLevelId: string;
      cells: Array<{ classId: string; subjectId: string; teacherId: string | null }>;
    }) => teachingAssignmentsApi.saveBulk(params),
    onSuccess: (_result, params) => {
      queryClient.invalidateQueries({
        queryKey: curriculumKeys.matrix(params.academicYearId, params.gradeLevelId),
      });
      queryClient.invalidateQueries({
        queryKey: ['teaching-assignments', 'completeness', params.academicYearId],
      });
      queryClient.invalidateQueries({ queryKey: ['class-subjects'] });
    },
  });
}

export function useTimetableCompleteness(
  academicYearId: string,
  gradeLevelId: string,
  classes: Array<{ id: string; name: string; nameAr?: string | null }>,
) {
  const classIds = classes.map((cls) => cls.id);
  return useQuery({
    queryKey: curriculumKeys.completeness(academicYearId, gradeLevelId, classIds),
    queryFn: () => teachingAssignmentsApi.getCompleteness(academicYearId, classes),
    enabled: Boolean(academicYearId && gradeLevelId),
  });
}
