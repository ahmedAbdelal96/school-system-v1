/**
 * Employee Command Center API Client
 */

import httpClient from './http-client';
import type {
  EmployeeWorkspaceResponse,
  EmployeeWorkItem,
  CompleteEmployeeTaskDto,
  AddEmployeeTaskCommentDto,
  WorkloadAnalytics,
} from '@/types/employee-command';

const EMPLOYEE_URL = '/employee';

export const employeeCommandApi = {
  getWorkspace: () =>
    httpClient.get<EmployeeWorkspaceResponse>(`${EMPLOYEE_URL}/workspace`),

  getTasks: (params?: { bucket?: string; domain?: string; severity?: string }) =>
    httpClient.get<EmployeeWorkItem[]>(`${EMPLOYEE_URL}/tasks`, { params }),

  completeTask: (id: string, data: CompleteEmployeeTaskDto) =>
    httpClient.post<EmployeeWorkItem>(`${EMPLOYEE_URL}/tasks/${id}/complete`, data),

  addComment: (id: string, data: AddEmployeeTaskCommentDto) =>
    httpClient.post<EmployeeWorkItem>(`${EMPLOYEE_URL}/tasks/${id}/comment`, data),

  getPerformance: () =>
    httpClient.get<WorkloadAnalytics>(`${EMPLOYEE_URL}/performance`),
};
