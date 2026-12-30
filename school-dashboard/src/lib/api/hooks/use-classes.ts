/**
 * Classes React Query Hooks
 * Provides data fetching, caching, and mutation hooks for class management
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { classesApi } from '../classes';
import { fetchAllClasses } from '../entity-lookups';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import type { QueryClassesDto, CreateClassDto, UpdateClassDto } from '@/types/classes';

// ============================================================================
// QUERY KEYS - Centralized for cache management
// ============================================================================

export const classesKeys = {
  all: ['classes'] as const,
  lists: () => [...classesKeys.all, 'list'] as const,
  list: (filters: QueryClassesDto) => [...classesKeys.lists(), filters] as const,
  teacherLists: () => [...classesKeys.all, 'teacher', 'list'] as const,
  teacherList: () => [...classesKeys.teacherLists(), 'me'] as const,
  teacherClassStudents: (classId: string) =>
    [...classesKeys.all, 'teacher', 'class', classId, 'students'] as const,
  details: () => [...classesKeys.all, 'detail'] as const,
  detail: (id: string) => [...classesKeys.details(), id] as const,
  bySchool: (schoolId: string) => [...classesKeys.all, 'school', schoolId] as const,
  byGradeLevel: (gradeLevelId: string) => [...classesKeys.all, 'gradeLevel', gradeLevelId] as const,
  capacity: (id: string) => [...classesKeys.all, 'capacity', id] as const,
};

interface TeacherClassesQueryOptions {
  enabled?: boolean;
}

interface ClassesQueryOptions {
  enabled?: boolean;
}

// ============================================================================
// QUERIES
// ============================================================================

/**
 * Fetch paginated list of classes with filters
 * @param params - Query parameters (pagination, search, filters)
 * @returns Query result with classes data
 */
export function useClassList(params?: QueryClassesDto, options: ClassesQueryOptions = {}) {
  return useQuery({
    queryKey: classesKeys.list(params || {}),
    queryFn: () => classesApi.getAll(params).then(res => res.data),
    enabled: options.enabled ?? true,
  });
}

/** All classes (every page) for counts/structural grids. */
export function useAllClasses(params?: { schoolId?: string; gradeLevelId?: string }) {
  return useQuery({
    queryKey: [...classesKeys.lists(), 'all-pages', params ?? {}] as const,
    queryFn: async () => {
      const data = await fetchAllClasses(params);
      return { data, total: data.length };
    },
  });
}

// Backward-compatible alias used by older pages.
export function useClassesList(params?: QueryClassesDto) {
  return useClassList(params);
}

/**
 * Fetch classes assigned to the authenticated teacher
 */
export function useTeacherClasses(options: TeacherClassesQueryOptions = {}) {
  return useQuery({
    queryKey: classesKeys.teacherList(),
    queryFn: () => classesApi.getTeacherClasses().then((res) => res.data),
    enabled: options.enabled ?? true,
  });
}

/**
 * Fetch students for a class assigned to the authenticated teacher
 */
export function useTeacherClassStudents(
  classId: string,
  options: TeacherClassesQueryOptions = {},
) {
  return useQuery({
    queryKey: classesKeys.teacherClassStudents(classId),
    queryFn: () => classesApi.getTeacherClassStudents(classId).then((res) => res.data),
    enabled: (options.enabled ?? true) && !!classId,
  });
}

/**
 * Fetch single class by ID with relations
 * @param id - Class ID
 * @returns Query result with class data including grade level and student count
 */
export function useClass(id: string) {
  return useQuery({
    queryKey: classesKeys.detail(id),
    queryFn: () => classesApi.getById(id).then(res => res.data.data),
    enabled: !!id,
  });
}

/**
 * Fetch all classes for a specific school
 * @param schoolId - School ID
 * @returns Query result with school's classes
 */
export function useClassesBySchool(schoolId: string) {
  return useQuery({
    queryKey: classesKeys.bySchool(schoolId),
    queryFn: () => classesApi.getBySchool(schoolId).then(res => res.data.data),
    enabled: !!schoolId,
  });
}

/**
 * Fetch all classes for a specific grade level
 * @param gradeLevelId - Grade Level ID
 * @returns Query result with grade level's classes
 */
export function useClassesByGradeLevel(gradeLevelId: string) {
  return useQuery({
    queryKey: classesKeys.byGradeLevel(gradeLevelId),
    queryFn: () => classesApi.getByGradeLevel(gradeLevelId).then(res => res.data.data),
    enabled: !!gradeLevelId,
  });
}

/**
 * Check class capacity information
 * @param id - Class ID
 * @returns Query result with capacity details
 */
export function useClassCapacity(id: string) {
  return useQuery({
    queryKey: classesKeys.capacity(id),
    queryFn: () => classesApi.checkCapacity(id).then(res => res.data),
    enabled: !!id,
  });
}

// ============================================================================
// MUTATIONS
// ============================================================================

/**
 * Create new class
 * Invalidates class lists on success
 */
export function useCreateClass() {
  const queryClient = useQueryClient();
  const t = useTranslations('classes');

  return useMutation({
    mutationFn: classesApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: classesKeys.lists() });
      toast.success(t('messages.createSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.createError'));
    },
  });
}

/**
 * Update existing class
 * Invalidates specific class and lists on success
 */
export function useUpdateClass() {
  const queryClient = useQueryClient();
  const t = useTranslations('classes');

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateClassDto }) =>
      classesApi.update(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: classesKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: classesKeys.lists() });
      toast.success(t('messages.updateSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.updateError'));
    },
  });
}

/**
 * Delete class (soft delete)
 * Invalidates class lists on success
 */
export function useDeleteClass() {
  const queryClient = useQueryClient();
  const t = useTranslations('classes');

  return useMutation({
    mutationFn: classesApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: classesKeys.lists() });
      toast.success(t('messages.deleteSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.deleteError'));
    },
  });
}

/**
 * Restore soft-deleted class
 * Invalidates class lists on success
 */
export function useRestoreClass() {
  const queryClient = useQueryClient();
  const t = useTranslations('classes');

  return useMutation({
    mutationFn: classesApi.restore,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: classesKeys.lists() });
      toast.success(t('messages.restoreSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.restoreError'));
    },
  });
}
