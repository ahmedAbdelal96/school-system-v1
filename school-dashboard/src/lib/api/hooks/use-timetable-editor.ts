/**
 * React Query hooks for the grid timetable editor + day structures.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  dayStructuresApi,
  roomsApi,
  timetableEditorApi,
  type EditorQuery,
} from '../timetable-editor';
import type { DayStructurePayload } from '@/types/timetable-editor';

export const timetableEditorKeys = {
  dayStructures: ['timetables', 'day-structures'] as const,
  rooms: ['timetables', 'rooms'] as const,
  options: (academicYearId: string) =>
    ['timetables', 'options', academicYearId] as const,
  editor: (q: EditorQuery) =>
    ['timetables', 'editor', q.sectionId, q.academicYearId, q.termId ?? ''] as const,
  versions: (q: EditorQuery) =>
    ['timetables', 'versions', q.sectionId, q.academicYearId, q.termId ?? ''] as const,
  view: (kind: string, id: string, yearId: string, termId: string) =>
    ['timetables', 'views', kind, id, yearId, termId] as const,
};

export function useDayStructures() {
  return useQuery({
    queryKey: timetableEditorKeys.dayStructures,
    queryFn: () => dayStructuresApi.list(),
  });
}

function useInvalidateDayStructures() {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({
      queryKey: timetableEditorKeys.dayStructures,
    });
}

export function useCreateDayStructure() {
  const invalidate = useInvalidateDayStructures();
  return useMutation({
    mutationFn: (payload: DayStructurePayload) =>
      dayStructuresApi.create(payload),
    onSuccess: invalidate,
  });
}

export function useUpdateDayStructure() {
  const invalidate = useInvalidateDayStructures();
  return useMutation({
    mutationFn: (params: { id: string; payload: DayStructurePayload }) =>
      dayStructuresApi.update(params.id, params.payload),
    onSuccess: invalidate,
  });
}

export function useCopyDayStructure() {
  const invalidate = useInvalidateDayStructures();
  return useMutation({
    mutationFn: (id: string) => dayStructuresApi.copy(id),
    onSuccess: invalidate,
  });
}

/** Combobox-ready lists (sections/teachers/rooms/…) with real ids. */
export function useTimetableOptions(academicYearId?: string, enabled = true) {
  return useQuery({
    queryKey: timetableEditorKeys.options(academicYearId ?? ''),
    queryFn: () => timetableEditorApi.getOptions(academicYearId),
    enabled,
  });
}

export function useRooms(enabled = true) {
  return useQuery({
    queryKey: timetableEditorKeys.rooms,
    queryFn: () => roomsApi.list(),
    enabled,
  });
}

function useInvalidateRooms() {
  const queryClient = useQueryClient();
  return async () => {
    await queryClient.invalidateQueries({
      queryKey: timetableEditorKeys.rooms,
    });
    await queryClient.invalidateQueries({
      queryKey: ['timetables', 'options'],
    });
    await queryClient.invalidateQueries({
      queryKey: ['timetables', 'editor'],
    });
  };
}

export function useCreateRoom() {
  const invalidate = useInvalidateRooms();
  return useMutation({
    mutationFn: (payload: { name: string; capacity?: number }) =>
      roomsApi.create(payload),
    onSuccess: invalidate,
  });
}

export function useDeleteRoom() {
  const invalidate = useInvalidateRooms();
  return useMutation({
    mutationFn: (id: string) => roomsApi.remove(id),
    onSuccess: invalidate,
  });
}

export function useTimetableEditor(query: EditorQuery) {
  return useQuery({
    queryKey: timetableEditorKeys.editor(query),
    queryFn: () => timetableEditorApi.getEditor(query),
    enabled: Boolean(query.sectionId && query.academicYearId),
  });
}

export function useTimetableVersions(query: EditorQuery, enabled: boolean) {
  return useQuery({
    queryKey: timetableEditorKeys.versions(query),
    queryFn: () => timetableEditorApi.listVersions(query),
    enabled: enabled && Boolean(query.sectionId && query.academicYearId),
  });
}

export function useTimetableView(
  kind: 'section' | 'teacher' | 'room',
  id: string,
  academicYearId: string,
  termId: string,
) {
  return useQuery({
    queryKey: timetableEditorKeys.view(kind, id, academicYearId, termId),
    queryFn: () => timetableEditorApi.getView(kind, id, academicYearId, termId),
    enabled: Boolean(id),
  });
}
