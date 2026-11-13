import httpClient from './http-client';
import type {
  AnnouncementEntity,
  CreateAnnouncementDto,
  UpdateAnnouncementDto,
  AnnouncementQueryDto,
  AnnouncementListResponse,
} from '@/types/announcements';

const BASE_URL = '/announcements';

export const announcementsApi = {
  // GET all with pagination and filters
  getAll: (params?: AnnouncementQueryDto) =>
    httpClient.get<AnnouncementListResponse>(BASE_URL, { params }),

  // GET by ID
  getById: (id: string) =>
    httpClient.get<AnnouncementEntity>(`${BASE_URL}/${id}`),

  // POST create
  create: (data: CreateAnnouncementDto) =>
    httpClient.post<AnnouncementEntity>(BASE_URL, data),

  // PATCH update
  update: (id: string, data: UpdateAnnouncementDto) =>
    httpClient.patch<AnnouncementEntity>(`${BASE_URL}/${id}`, data),

  // DELETE
  delete: (id: string) =>
    httpClient.delete(`${BASE_URL}/${id}`),

  // Pin/Unpin
  pin: (id: string) =>
    httpClient.post<AnnouncementEntity>(`${BASE_URL}/${id}/pin`),

  unpin: (id: string) =>
    httpClient.post<AnnouncementEntity>(`${BASE_URL}/${id}/unpin`),

  // Archive/Restore
  archive: (id: string) =>
    httpClient.post<AnnouncementEntity>(`${BASE_URL}/${id}/archive`),

  restore: (id: string) =>
    httpClient.post<AnnouncementEntity>(`${BASE_URL}/${id}/restore`),
};
