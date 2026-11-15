'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  assignStudentPlacement,
  bulkAssignStudentPlacement,
  enrollStudent,
  getAllStudentEnrollments,
  getPendingPlacements,
  getPlacementClasses,
  getStudentEnrollment,
  getStudentPlacementHistory,
  moveStudentPlacement,
  removeStudentPlacement,
  AssignStudentPlacementDto,
  BulkAssignStudentPlacementDto,
  EnrollStudentDto,
  MoveStudentPlacementDto,
  RemoveStudentPlacementDto,
} from '../student-placement';

export const placementQueryKeys = {
  all: ['student-placements'] as const,
  pending: (yearId?: string, gradeId?: string, page?: number) =>
    [...placementQueryKeys.all, 'pending', yearId, gradeId, page] as const,
  classes: (yearId?: string, gradeId?: string) =>
    [...placementQueryKeys.all, 'classes', yearId, gradeId] as const,
  enrollment: (studentId?: string, yearId?: string) =>
    [...placementQueryKeys.all, 'enrollment', studentId, yearId] as const,
  history: (studentId?: string, yearId?: string) =>
    [...placementQueryKeys.all, 'history', studentId, yearId] as const,
  allEnrollments: (studentId?: string) =>
    [...placementQueryKeys.all, 'allEnrollments', studentId] as const,
};

export function useAllStudentEnrollments(studentId?: string) {
  return useQuery({
    queryKey: placementQueryKeys.allEnrollments(studentId),
    queryFn: () => getAllStudentEnrollments(studentId!),
    enabled: Boolean(studentId),
    staleTime: 1000 * 30,
  });
}

export function useEnrollStudent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: EnrollStudentDto) => enrollStudent(dto),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: placementQueryKeys.allEnrollments(variables.studentId),
      });
      queryClient.invalidateQueries({
        queryKey: placementQueryKeys.enrollment(variables.studentId, variables.academicYearId),
      });
      queryClient.invalidateQueries({ queryKey: ['students', variables.studentId] });
    },
  });
}

export function usePendingPlacements(
  academicYearId?: string,
  gradeLevelId?: string,
  page = 1
) {
  return useQuery({
    queryKey: placementQueryKeys.pending(academicYearId, gradeLevelId, page),
    queryFn: () => getPendingPlacements(academicYearId!, gradeLevelId!, page),
    enabled: Boolean(academicYearId && gradeLevelId),
    staleTime: 1000 * 30, // 30 seconds
  });
}

export function usePlacementClasses(academicYearId?: string, gradeLevelId?: string) {
  return useQuery({
    queryKey: placementQueryKeys.classes(academicYearId, gradeLevelId),
    queryFn: () => getPlacementClasses(academicYearId!, gradeLevelId!),
    enabled: Boolean(academicYearId && gradeLevelId),
    staleTime: 1000 * 30,
  });
}

export function useStudentEnrollment(studentId?: string, academicYearId?: string) {
  return useQuery({
    queryKey: placementQueryKeys.enrollment(studentId, academicYearId),
    queryFn: () => getStudentEnrollment(studentId!, academicYearId!),
    enabled: Boolean(studentId && academicYearId),
    staleTime: 1000 * 30,
  });
}

export function useStudentPlacementHistory(studentId?: string, academicYearId?: string) {
  return useQuery({
    queryKey: placementQueryKeys.history(studentId, academicYearId),
    queryFn: () => getStudentPlacementHistory(studentId!, academicYearId!),
    enabled: Boolean(studentId && academicYearId),
    staleTime: 1000 * 30,
  });
}

export function useAssignStudentPlacement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: AssignStudentPlacementDto) => assignStudentPlacement(dto),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: placementQueryKeys.pending(variables.academicYearId, variables.gradeLevelId),
      });
      queryClient.invalidateQueries({
        queryKey: placementQueryKeys.classes(variables.academicYearId, variables.gradeLevelId),
      });
      queryClient.invalidateQueries({
        queryKey: placementQueryKeys.enrollment(variables.studentId, variables.academicYearId),
      });
      queryClient.invalidateQueries({
        queryKey: placementQueryKeys.history(variables.studentId, variables.academicYearId),
      });
      queryClient.invalidateQueries({ queryKey: ['students', variables.studentId] });
    },
  });
}

export function useMoveStudentPlacement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: MoveStudentPlacementDto) => moveStudentPlacement(dto),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: placementQueryKeys.pending(variables.academicYearId, variables.gradeLevelId),
      });
      queryClient.invalidateQueries({
        queryKey: placementQueryKeys.classes(variables.academicYearId, variables.gradeLevelId),
      });
      queryClient.invalidateQueries({
        queryKey: placementQueryKeys.enrollment(variables.studentId, variables.academicYearId),
      });
      queryClient.invalidateQueries({
        queryKey: placementQueryKeys.history(variables.studentId, variables.academicYearId),
      });
      queryClient.invalidateQueries({ queryKey: ['students', variables.studentId] });
    },
  });
}

export function useRemoveStudentPlacement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: RemoveStudentPlacementDto) => removeStudentPlacement(dto),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: placementQueryKeys.pending(variables.academicYearId, variables.gradeLevelId),
      });
      queryClient.invalidateQueries({
        queryKey: placementQueryKeys.classes(variables.academicYearId, variables.gradeLevelId),
      });
      queryClient.invalidateQueries({
        queryKey: placementQueryKeys.enrollment(variables.studentId, variables.academicYearId),
      });
      queryClient.invalidateQueries({
        queryKey: placementQueryKeys.history(variables.studentId, variables.academicYearId),
      });
      queryClient.invalidateQueries({ queryKey: ['students', variables.studentId] });
    },
  });
}

export function useBulkAssignStudentPlacement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: BulkAssignStudentPlacementDto) => bulkAssignStudentPlacement(dto),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: placementQueryKeys.pending(variables.academicYearId, variables.gradeLevelId),
      });
      queryClient.invalidateQueries({
        queryKey: placementQueryKeys.classes(variables.academicYearId, variables.gradeLevelId),
      });
      variables.studentIds.forEach((id) => {
        queryClient.invalidateQueries({
          queryKey: placementQueryKeys.enrollment(id, variables.academicYearId),
        });
        queryClient.invalidateQueries({
          queryKey: placementQueryKeys.history(id, variables.academicYearId),
        });
        queryClient.invalidateQueries({ queryKey: ['students', id] });
      });
    },
  });
}
