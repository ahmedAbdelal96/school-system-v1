import httpClient from './http-client';

const B = '/admin-operations';
const get = <T = any>(url: string, params?: any) => httpClient.get<T>(url, { params }).then((r) => r.data);
const post = <T = any>(url: string, body?: any) => httpClient.post<T>(url, body ?? {}).then((r) => r.data);
const patch = <T = any>(url: string, body?: any) => httpClient.patch<T>(url, body ?? {}).then((r) => r.data);

export const adminOpsApi = {
  activityOverview: () => get(`${B}/activities/overview`),
  createActivity: (dto: any) => post(`${B}/activities`, dto),
  bulkRegister: (id: string, dto: any) => post(`${B}/activities/${id}/bulk-register`, dto),
  consent: (id: string, studentId: string, approved: boolean) =>
    post(`${B}/activities/${id}/consent`, { studentId, approved }),
  cancelRegistration: (id: string, studentId: string) =>
    post(`${B}/activities/${id}/cancel-registration`, { studentId }),
  participants: (id: string) => get(`${B}/activities/${id}/participants`),
  activityAttendance: (id: string, dto: any) => post(`${B}/activities/${id}/attendance`, dto),
  followUps: () => get(`${B}/clinic/follow-ups`),
  createFollowUp: (dto: any) => post(`${B}/clinic/follow-ups`, dto),
  closeFollowUp: (id: string) => post(`${B}/clinic/follow-ups/${id}/close`, {}),
  borrowByScan: (dto: any) => post(`${B}/library/borrow-by-scan`, dto),
  overdue: () => get(`${B}/library/overdue`),
  remindOverdue: () => post(`${B}/library/overdue/remind`),
  startStocktake: () => post(`${B}/library/stocktakes`),
  countStocktake: (id: string, bookCode: string) => post(`${B}/library/stocktakes/${id}/count`, { bookCode }),
  closeStocktake: (id: string) => post(`${B}/library/stocktakes/${id}/close`),
  addStop: (routeId: string, dto: any) => post(`${B}/transport/routes/${routeId}/stops`, dto),
  bulkAssign: (routeId: string, dto: any) => post(`${B}/transport/routes/${routeId}/bulk-assign`, dto),
  manifest: (routeId: string) => get(`${B}/transport/routes/${routeId}/manifest`),
  leavePolicy: () => get(`${B}/hr/leave-policy`),
  saveLeavePolicy: (dto: any) => patch(`${B}/hr/leave-policy`, dto),
  attendanceDay: (date: string) => get(`${B}/hr/employee-attendance`, { date }),
  bulkAttendance: (dto: any) => post(`${B}/hr/employee-attendance/bulk`, dto),
  vacancies: () => get(`${B}/hr/vacancies`),
  createVacancy: (dto: any) => post(`${B}/hr/vacancies`, dto),
  addJobApplication: (id: string, dto: any) => post(`${B}/hr/vacancies/${id}/applications`, dto),
  jobStatus: (id: string, status: string) => patch(`${B}/hr/job-applications/${id}`, { status }),
  admissionLink: () => get(`${B}/admissions/link`),
  admissions: () => get(`${B}/admissions`),
  reviewAdmission: (id: string, dto: any) => patch(`${B}/admissions/${id}/review`, dto),
  convertAdmission: (id: string, dto: any) => post(`${B}/admissions/${id}/convert`, dto),
  issueGatePass: (studentId: string) => post(`${B}/gate/passes`, { studentId }),
  gateScan: (token: string, lateAfter: string) => post(`${B}/gate/scan`, { token, lateAfter }),
  // Public (no auth header needed; httpClient simply has no token then)
  publicAdmissionInfo: (code: string) => get(`${B}/public/admission/${code}`),
  submitAdmission: (code: string, dto: any) => post(`${B}/public/admission/${code}`, dto),
  admissionStatus: (code: string, trackingCode: string, phone: string) =>
    get(`${B}/public/admission/${code}/status`, { trackingCode, phone }),
};
