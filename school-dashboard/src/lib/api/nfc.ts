import httpClient from './http-client';
import type {
  AssignNfcTagDto,
  CreateNfcTagDto,
  NfcCardHistoryResponseEntity,
  NfcCardUsageLogEntity,
  NfcAssignableStudentsResponse,
  NfcScanResolutionEntity,
  NfcTagEntity,
  NfcTagReplacementResponseEntity,
  NfcUsageTimelineResponseEntity,
  QueryNfcCardHistoryDto,
  QueryNfcTagsDto,
  QueryNfcUsageDto,
  QueryAssignableNfcStudentsDto,
  ReplaceNfcTagDto,
  UpdateNfcTagDto,
} from '@/types/nfc';

const BASE_URL = '/nfc';

export const nfcApi = {
  listTags: (params?: QueryNfcTagsDto) =>
    httpClient.get<NfcTagEntity[]>(`${BASE_URL}/tags`, { params }),

  listAssignableStudents: (params?: QueryAssignableNfcStudentsDto) =>
    httpClient.get<NfcAssignableStudentsResponse>(`${BASE_URL}/tags/assignable-students`, { params }),

  getTag: (id: string) => httpClient.get<NfcTagEntity>(`${BASE_URL}/tags/${id}`),

  createTag: (payload: CreateNfcTagDto) => httpClient.post<NfcTagEntity>(`${BASE_URL}/tags`, payload),

  updateTag: (id: string, payload: UpdateNfcTagDto) =>
    httpClient.patch<NfcTagEntity>(`${BASE_URL}/tags/${id}`, payload),

  assignTag: (id: string, payload: AssignNfcTagDto) =>
    httpClient.patch<NfcTagEntity>(`${BASE_URL}/tags/${id}/assign`, payload),

  unassignTag: (id: string) => httpClient.patch<NfcTagEntity>(`${BASE_URL}/tags/${id}/unassign`),

  activateTag: (id: string) => httpClient.patch<NfcTagEntity>(`${BASE_URL}/tags/${id}/activate`),

  deactivateTag: (id: string) => httpClient.patch<NfcTagEntity>(`${BASE_URL}/tags/${id}/deactivate`),

  markLost: (id: string) => httpClient.patch<NfcTagEntity>(`${BASE_URL}/tags/${id}/lost`),

  markStolen: (id: string) => httpClient.patch<NfcTagEntity>(`${BASE_URL}/tags/${id}/stolen`),

  markBroken: (id: string) => httpClient.patch<NfcTagEntity>(`${BASE_URL}/tags/${id}/broken`),

  replaceTag: (id: string, payload: ReplaceNfcTagDto) =>
    httpClient.post<NfcTagReplacementResponseEntity>(`${BASE_URL}/tags/${id}/replace`, payload),

  lookupTag: (uid: string) =>
    httpClient.get<NfcTagEntity>(`${BASE_URL}/tags/lookup/${encodeURIComponent(uid.trim())}`),

  getStudentCurrentCard: (studentId: string) =>
    httpClient.get<NfcTagEntity>(`${BASE_URL}/students/${studentId}/current-card`),

  getStudentCardHistory: (studentId: string, params?: QueryNfcCardHistoryDto) =>
    httpClient.get<NfcCardHistoryResponseEntity>(`${BASE_URL}/students/${studentId}/card-history`, { params }),

  getTagHistory: (tagId: string, params?: QueryNfcCardHistoryDto) =>
    httpClient.get<NfcCardHistoryResponseEntity>(`${BASE_URL}/tags/${tagId}/history`, { params }),

  getTagUsage: (tagId: string, params?: QueryNfcUsageDto) =>
    httpClient.get<NfcUsageTimelineResponseEntity>(`${BASE_URL}/tags/${tagId}/usage`, { params }),

  getUsageTimeline: (params?: QueryNfcUsageDto) =>
    httpClient.get<NfcUsageTimelineResponseEntity>(`${BASE_URL}/usage`, { params }),

  getScanResolution: (eventId: string) =>
    httpClient.get<NfcScanResolutionEntity>(`${BASE_URL}/scans/events/${eventId}/resolution`),
};
