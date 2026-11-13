import httpClient from './http-client';
import { 
  ActivityEntity, 
  ActivityListResponse, 
  ActivityQueryDto, 
  CreateActivityDto, 
  UpdateActivityDto,
  AddSupervisorDto,
  RegisterStudentDto,
  RegistrationsListResponse,
  ActivityRegistrationsQueryDto,
  MarkAttendanceDto,
  ActivityAttendanceEntity,
  ActivityAttendanceQueryDto,
  AttendanceListResponse,
  ActivityStats,
  MarkActivityAttendanceDto,
  ActivityAttendanceStatsEntity,
  StudentActivitySummaryEntity
} from '@/types/activities';

const BASE_URL = '/activities';
const ATTENDANCE_URL = '/activity-attendance';

export const activitiesApi = {
  // Activities CRUD
  getAll: (params?: ActivityQueryDto) => 
    httpClient.get<ActivityListResponse>(BASE_URL, { params }),
    
  getById: (id: string) => 
    httpClient.get<ActivityEntity>(`${BASE_URL}/${id}`),
    
  create: (data: CreateActivityDto) => 
    httpClient.post<ActivityEntity>(BASE_URL, data),
    
  update: (id: string, data: UpdateActivityDto) => 
    httpClient.put<ActivityEntity>(`${BASE_URL}/${id}`, data),
    
  delete: (id: string) => 
    httpClient.delete(`${BASE_URL}/${id}`),

  // Supervisors
  addSupervisor: (activityId: string, data: AddSupervisorDto) =>
    httpClient.post(`${BASE_URL}/${activityId}/supervisors`, data),
    
  removeSupervisor: (activityId: string, teacherId: string) =>
    httpClient.delete(`${BASE_URL}/${activityId}/supervisors/${teacherId}`),

  // Registrations
  getRegistrations: (activityId: string, params?: ActivityRegistrationsQueryDto) =>
    httpClient.get<RegistrationsListResponse>(`${BASE_URL}/${activityId}/registrations`, { params }),

  registerStudent: (activityId: string, data: RegisterStudentDto) =>
    httpClient.post(`${BASE_URL}/${activityId}/registrations`, data),
    
  unregisterStudent: (activityId: string, studentId: string) =>
    httpClient.delete(`${BASE_URL}/${activityId}/registrations/${studentId}`),

  // Attendance (Legacy / Single)
  getAttendance: (activityId: string, params?: ActivityAttendanceQueryDto) =>
    httpClient.get<AttendanceListResponse>(`${BASE_URL}/${activityId}/attendance`, { params }),

  markAttendance: (activityId: string, data: MarkAttendanceDto) =>
    httpClient.post(`${BASE_URL}/${activityId}/attendance`, data),

  // Attendance (New Module) - direct /activity-attendance endpoints
  getAllAttendance: (params?: ActivityAttendanceQueryDto) =>
    httpClient.get<{ data: AttendanceListResponse }>(`${ATTENDANCE_URL}`, { params }),

  markSessionAttendance: (data: MarkActivityAttendanceDto) =>
    httpClient.post<{success: boolean; count: number}>(`${ATTENDANCE_URL}/mark-session`, data),
    
  getAttendanceByDate: (activityId: string, date: string) => 
    httpClient.get<ActivityAttendanceEntity[]>(`${ATTENDANCE_URL}/session/${activityId}/${date}`),

  getActivityStats: (activityId: string) =>
    httpClient.get<ActivityAttendanceStatsEntity>(`${ATTENDANCE_URL}/stats/activity/${activityId}`),

  getStudentSummary: (studentId: string, from?: string, to?: string) =>
    httpClient.get<StudentActivitySummaryEntity>(`${ATTENDANCE_URL}/student/${studentId}/summary`, { params: { dateFrom: from, dateTo: to } }),

  // Stats
  getStats: (schoolId?: string) =>
     httpClient.get<{data: ActivityStats}>(`${BASE_URL}/stats/overview`, { params: { schoolId } }),
};
