import httpClient from '@/lib/api/http-client';
import { API_ENDPOINTS } from '@/lib/api/config';
import type {
  ComplaintCategory,
  ComplaintDetail,
  CreateComplaintPayload,
  QueryMyComplaintsParams,
  QueryComplaintsParams,
  ChangeComplaintStatusPayload,
  CreatePublicResponsePayload,
  CreateInternalNotePayload,
  PaginatedComplaintsResponse,
} from '../types/complaints';

export const complaintsApi = {
  // GET Categories
  getCategories: () =>
    httpClient.get<ComplaintCategory[]>(API_ENDPOINTS.complaints.categories),

  // POST Create Complaint
  createComplaint: (payload: CreateComplaintPayload) =>
    httpClient.post<ComplaintDetail>(API_ENDPOINTS.complaints.create, payload),

  // GET User's own complaints
  getMyComplaints: (params?: QueryMyComplaintsParams) =>
    httpClient.get<PaginatedComplaintsResponse>(API_ENDPOINTS.complaints.myList, { params }),

  // GET User's single complaint
  getMyComplaint: (id: string) =>
    httpClient.get<ComplaintDetail>(API_ENDPOINTS.complaints.myGet(id)),

  // GET Management complaints list
  getManagementComplaints: (params?: QueryComplaintsParams) =>
    httpClient.get<PaginatedComplaintsResponse>(API_ENDPOINTS.complaints.managementList, { params }),

  // GET Management complaint detail
  getManagementComplaint: (id: string) =>
    httpClient.get<ComplaintDetail>(API_ENDPOINTS.complaints.managementGet(id)),

  // PATCH Change Status
  changeStatus: (id: string, payload: ChangeComplaintStatusPayload) =>
    httpClient.patch<ComplaintDetail>(API_ENDPOINTS.complaints.changeStatus(id), payload),

  // POST Add Public Response
  addPublicResponse: (id: string, payload: CreatePublicResponsePayload) =>
    httpClient.post<ComplaintDetail>(API_ENDPOINTS.complaints.addResponse(id), payload),

  // POST Add Internal Note
  addInternalNote: (id: string, payload: CreateInternalNotePayload) =>
    httpClient.post<ComplaintDetail>(API_ENDPOINTS.complaints.addInternalNote(id), payload),
};
