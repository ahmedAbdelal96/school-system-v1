import httpClient from '@/lib/api/http-client';
import { API_ENDPOINTS } from '@/lib/api/config';
import type {
  EarlyLeavePayload,
  OperationalRequest,
  OperationalRequestListResponse,
  ParentAbsencePayload,
  RequestListParams,
  StaffRequestPayload,
} from '../types/operational-requests';

const unwrap = <T>(response: { data: T }) => response.data;

export const operationalRequestsApi = {
  getParentRequests: (params?: RequestListParams) =>
    httpClient.get<OperationalRequestListResponse>(API_ENDPOINTS.operationalRequests.parentList, { params }).then(unwrap),
  createParentAbsence: (studentId: string, payload: ParentAbsencePayload) =>
    httpClient.post<OperationalRequest>(API_ENDPOINTS.operationalRequests.parentAbsence, payload, { params: { studentId } }).then(unwrap),
  createEarlyLeave: (studentId: string, payload: EarlyLeavePayload) =>
    httpClient.post<OperationalRequest>(API_ENDPOINTS.operationalRequests.parentEarlyLeave, payload, { params: { studentId } }).then(unwrap),
  cancelParent: (id: string, reason?: string) =>
    httpClient.patch<OperationalRequest>(API_ENDPOINTS.operationalRequests.parentCancel(id), { reason }).then(unwrap),
  getStaffRequests: (params?: RequestListParams) =>
    httpClient.get<OperationalRequestListResponse>(API_ENDPOINTS.operationalRequests.staffList, { params }).then(unwrap),
  createStaffRequest: (payload: StaffRequestPayload) =>
    httpClient.post<OperationalRequest>(API_ENDPOINTS.operationalRequests.staffCreate, payload).then(unwrap),
  cancelStaff: (id: string, reason?: string) =>
    httpClient.patch<OperationalRequest>(API_ENDPOINTS.operationalRequests.staffCancel(id), { reason }).then(unwrap),
  getManagementRequests: (params?: RequestListParams) =>
    httpClient.get<OperationalRequestListResponse>(API_ENDPOINTS.operationalRequests.managementList, { params }).then(unwrap),
  approve: (id: string, comment?: string) =>
    httpClient.patch<OperationalRequest>(API_ENDPOINTS.operationalRequests.approve(id), { comment }).then(unwrap),
  reject: (id: string, comment: string) =>
    httpClient.patch<OperationalRequest>(API_ENDPOINTS.operationalRequests.reject(id), { comment }).then(unwrap),
};
