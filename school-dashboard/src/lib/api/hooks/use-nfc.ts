import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import { nfcApi } from '../nfc';
import type {
  AssignNfcTagDto,
  CreateNfcTagDto,
  NfcCardHistoryResponseEntity,
  NfcTagEntity,
  NfcTagReplacementResponseEntity,
  NfcUsageTimelineResponseEntity,
  QueryNfcCardHistoryDto,
  QueryNfcTagsDto,
  QueryAssignableNfcStudentsDto,
  QueryNfcUsageDto,
  ReplaceNfcTagDto,
  UpdateNfcTagDto,
} from '@/types/nfc';

interface MutationToastOptions {
  suppressSuccessToast?: boolean;
  suppressErrorToast?: boolean;
}

export const nfcKeys = {
  all: ['nfc'] as const,
  tags: () => [...nfcKeys.all, 'tags'] as const,
  assignableStudents: (params: QueryAssignableNfcStudentsDto) =>
    [...nfcKeys.all, 'assignable-students', params] as const,
  tag: (id: string) => [...nfcKeys.all, 'tag', id] as const,
  lookup: (uid: string) => [...nfcKeys.all, 'lookup', uid] as const,
  studentCurrentCard: (studentId: string) => [...nfcKeys.all, 'student', studentId, 'current-card'] as const,
  studentCardHistory: (studentId: string, filters: QueryNfcCardHistoryDto) =>
    [...nfcKeys.all, 'student', studentId, 'card-history', filters] as const,
  tagHistory: (tagId: string, filters: QueryNfcCardHistoryDto) =>
    [...nfcKeys.all, 'tag', tagId, 'history', filters] as const,
  tagUsage: (tagId: string, filters: QueryNfcUsageDto) =>
    [...nfcKeys.all, 'tag', tagId, 'usage', filters] as const,
  usageTimeline: (filters: QueryNfcUsageDto) => [...nfcKeys.all, 'usage', filters] as const,
  scanResolution: (eventId: string) => [...nfcKeys.all, 'scan-resolution', eventId] as const,
};

function useNfcMutation<TVariables>(
  mutationFn: (variables: TVariables) => Promise<unknown>,
  options: MutationToastOptions | undefined,
  successMessageKey: string,
) {
  const queryClient = useQueryClient();
  const t = useTranslations('nfc');

  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: nfcKeys.all });
      if (!options?.suppressSuccessToast) {
        toast.success(t(successMessageKey));
      }
    },
    onError: (error: any) => {
      if (!options?.suppressErrorToast) {
        toast.error(error?.response?.data?.message || t('messages.error'));
      }
    },
  });
}

export function useNfcTags(params?: QueryNfcTagsDto) {
  return useQuery({
    queryKey: [...nfcKeys.tags(), params || {}] as const,
    queryFn: () => nfcApi.listTags(params).then((res) => res.data),
  });
}

export function useAssignableNfcStudents(params: QueryAssignableNfcStudentsDto, enabled = true) {
  return useQuery({
    queryKey: nfcKeys.assignableStudents(params),
    queryFn: () => nfcApi.listAssignableStudents(params).then((response) => response.data),
    enabled,
  });
}

export function useNfcTag(id: string) {
  return useQuery({
    queryKey: nfcKeys.tag(id),
    queryFn: () => nfcApi.getTag(id).then((res) => res.data),
    enabled: Boolean(id),
  });
}

export function useLookupNfcTag(uid: string, enabled = true) {
  return useQuery({
    queryKey: nfcKeys.lookup(uid),
    queryFn: () => nfcApi.lookupTag(uid).then((res) => res.data),
    enabled: enabled && Boolean(uid.trim()),
  });
}

export function useCreateNfcTag(options: MutationToastOptions = {}) {
  return useNfcMutation<CreateNfcTagDto>(
    (payload) => nfcApi.createTag(payload),
    options,
    'messages.createSuccess',
  ) as ReturnType<typeof useMutation<NfcTagEntity, unknown, CreateNfcTagDto>>;
}

export function useUpdateNfcTag(options: MutationToastOptions = {}) {
  return useNfcMutation<{ id: string; payload: UpdateNfcTagDto }>(
    ({ id, payload }) => nfcApi.updateTag(id, payload),
    options,
    'messages.updateSuccess',
  ) as ReturnType<typeof useMutation<NfcTagEntity, unknown, { id: string; payload: UpdateNfcTagDto }>>;
}

export function useAssignNfcTag(options: MutationToastOptions = {}) {
  return useNfcMutation<{ id: string; payload: AssignNfcTagDto }>(
    ({ id, payload }) => nfcApi.assignTag(id, payload),
    options,
    'messages.assignSuccess',
  ) as ReturnType<typeof useMutation<NfcTagEntity, unknown, { id: string; payload: AssignNfcTagDto }>>;
}

export function useUnassignNfcTag(options: MutationToastOptions = {}) {
  return useNfcMutation<string>(
    (id) => nfcApi.unassignTag(id),
    options,
    'messages.unassignSuccess',
  ) as ReturnType<typeof useMutation<NfcTagEntity, unknown, string>>;
}

export function useActivateNfcTag(options: MutationToastOptions = {}) {
  return useNfcMutation<string>(
    (id) => nfcApi.activateTag(id),
    options,
    'messages.statusUpdated',
  ) as ReturnType<typeof useMutation<NfcTagEntity, unknown, string>>;
}

export function useDeactivateNfcTag(options: MutationToastOptions = {}) {
  return useNfcMutation<string>(
    (id) => nfcApi.deactivateTag(id),
    options,
    'messages.statusUpdated',
  ) as ReturnType<typeof useMutation<NfcTagEntity, unknown, string>>;
}

export function useMarkNfcTagLost(options: MutationToastOptions = {}) {
  return useNfcMutation<string>(
    (id) => nfcApi.markLost(id),
    options,
    'messages.statusUpdated',
  ) as ReturnType<typeof useMutation<NfcTagEntity, unknown, string>>;
}

export function useMarkNfcTagStolen(options: MutationToastOptions = {}) {
  return useNfcMutation<string>(
    (id) => nfcApi.markStolen(id),
    options,
    'messages.statusUpdated',
  ) as ReturnType<typeof useMutation<NfcTagEntity, unknown, string>>;
}

export function useMarkNfcTagBroken(options: MutationToastOptions = {}) {
  return useNfcMutation<string>(
    (id) => nfcApi.markBroken(id),
    options,
    'messages.statusUpdated',
  ) as ReturnType<typeof useMutation<NfcTagEntity, unknown, string>>;
}

export function useReplaceNfcTag(options: MutationToastOptions = {}) {
  return useNfcMutation<{ id: string; payload: ReplaceNfcTagDto }>(
    ({ id, payload }) => nfcApi.replaceTag(id, payload),
    options,
    'messages.replaceSuccess',
  ) as ReturnType<typeof useMutation<NfcTagReplacementResponseEntity, unknown, { id: string; payload: ReplaceNfcTagDto }>>;
}

export function useStudentCurrentCard(studentId: string) {
  return useQuery({
    queryKey: nfcKeys.studentCurrentCard(studentId),
    queryFn: () => nfcApi.getStudentCurrentCard(studentId).then((res) => res.data),
    enabled: Boolean(studentId),
  });
}

export function useStudentCardHistory(studentId: string, params: QueryNfcCardHistoryDto = {}) {
  return useQuery({
    queryKey: nfcKeys.studentCardHistory(studentId, params),
    queryFn: () => nfcApi.getStudentCardHistory(studentId, params).then((res) => res.data),
    enabled: Boolean(studentId),
  });
}

export function useNfcTagHistory(tagId: string, params: QueryNfcCardHistoryDto = {}) {
  return useQuery({
    queryKey: nfcKeys.tagHistory(tagId, params),
    queryFn: () => nfcApi.getTagHistory(tagId, params).then((res) => res.data),
    enabled: Boolean(tagId),
  });
}

export function useNfcTagUsage(tagId: string, params: QueryNfcUsageDto = {}) {
  return useQuery({
    queryKey: nfcKeys.tagUsage(tagId, params),
    queryFn: () => nfcApi.getTagUsage(tagId, params).then((res) => res.data),
    enabled: Boolean(tagId),
  });
}

export function useNfcUsageTimeline(params: QueryNfcUsageDto = {}) {
  return useQuery({
    queryKey: nfcKeys.usageTimeline(params),
    queryFn: () => nfcApi.getUsageTimeline(params).then((res) => res.data),
  });
}

export function useNfcScanResolution(eventId: string) {
  return useQuery({
    queryKey: nfcKeys.scanResolution(eventId),
    queryFn: () => nfcApi.getScanResolution(eventId).then((res) => res.data),
    enabled: Boolean(eventId),
  });
}
