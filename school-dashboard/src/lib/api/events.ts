import httpClient from './http-client';
import type {
  EventEntity,
  CreateEventDto,
  UpdateEventDto,
  EventQueryDto,
  EventListResponse,
  RsvpDto,
} from '@/types/events';

const BASE_URL = '/events';

export const eventsApi = {
  // GET all with pagination and filters
  getAll: (params?: EventQueryDto) =>
    httpClient.get<EventListResponse>(BASE_URL, { params }),

  // GET upcoming
  getUpcoming: (limit?: number) =>
    httpClient.get<EventEntity[]>(`${BASE_URL}/upcoming`, { params: { limit } }),

  // GET calendar view
  getCalendar: (month?: number, year?: number) =>
    httpClient.get<EventEntity[]>(`${BASE_URL}/calendar`, { params: { month, year } }),

  // GET by ID
  getById: (id: string) =>
    httpClient.get<EventEntity>(`${BASE_URL}/${id}`),

  // POST create
  create: (data: CreateEventDto) =>
    httpClient.post<EventEntity>(BASE_URL, data),

  // PATCH update
  update: (id: string, data: UpdateEventDto) =>
    httpClient.patch<EventEntity>(`${BASE_URL}/${id}`, data),

  // DELETE
  delete: (id: string) =>
    httpClient.delete(`${BASE_URL}/${id}`),

  // Status Management
  cancel: (id: string, reason: string) =>
    httpClient.post<EventEntity>(`${BASE_URL}/${id}/cancel`, { reason }),
  
  confirm: (id: string) =>
    httpClient.post<EventEntity>(`${BASE_URL}/${id}/confirm`),

  // RSVP
  submitRsvp: (id: string, data: RsvpDto) =>
    httpClient.post(`${BASE_URL}/${id}/rsvp`, data),
    
  cancelRsvp: (id: string) =>
    httpClient.delete(`${BASE_URL}/${id}/rsvp`),
    
  getMyRsvp: (id: string) =>
    httpClient.get(`${BASE_URL}/${id}/my-rsvp`),
};
