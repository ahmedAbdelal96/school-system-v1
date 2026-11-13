import httpClient from './http-client';
import type { CreateStudentAdmissionDto, StudentAdmissionResponse } from '@/types/student-admission';

const BASE_URL = '/student-admissions';

export const studentAdmissionsApi = {
  checkDuplicates: (params: { email?: string; nationalId?: string; admissionNumber?: string }) =>
    httpClient.get<{ email: boolean; nationalId: boolean; admissionNumber: boolean }>(`${BASE_URL}/check`, { params }),
  create: (data: CreateStudentAdmissionDto) =>
    httpClient.post<StudentAdmissionResponse>(BASE_URL, data),
  updateStatus: (id: string, status: string) =>
    httpClient.patch(`${BASE_URL}/${id}/status`, { status }),
};
