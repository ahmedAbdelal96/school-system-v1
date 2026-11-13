import httpClient from './http-client';
import type {
  AttendanceRiskListQueryDto,
  AttendanceRiskListResponse,
  AttendanceOverviewQueryDto,
  ClassAttendanceStudentsQueryDto,
  ClassAttendanceStudentsResponse,
  ClassAttendanceSummaryQueryDto,
  ClassAttendanceSummaryResponse,
  ClassAttendanceTrendResponse,
  ClassSessionReportQueryDto,
  ClassSessionStudentsQueryDto,
  ClassSessionStudentsResponse,
  ClassSessionSummaryResponse,
  ClassSessionTimetableResponse,
  DailyMovementExceptionsResponse,
  DailyMovementLateArrivalsResponse,
  DailyMovementMissingCheckoutsResponse,
  DailyMovementReportQueryDto,
  DailyMovementSummaryResponse,
  SchoolAttendanceOverviewBreakdownResponse,
  SchoolAttendanceOverviewResponse,
  SchoolAttendanceOverviewTrendResponse,
  StudentAttendanceHistoryQueryDto,
  StudentAttendanceHistoryResponse,
  StudentAttendanceSummaryQueryDto,
  StudentAttendanceSummaryResponse,
  StudentAttendanceTrendResponse,
} from '@/types/attendance-reports';

const BASE_URL = '/attendance-reports';

export const attendanceReportsApi = {
  getOverviewSummary: (params: AttendanceOverviewQueryDto) =>
    httpClient.get<SchoolAttendanceOverviewResponse>(`${BASE_URL}/overview`, { params }),

  getOverviewTrend: (params: AttendanceOverviewQueryDto) =>
    httpClient.get<SchoolAttendanceOverviewTrendResponse>(`${BASE_URL}/overview/trend`, {
      params,
    }),

  getOverviewBreakdown: (params: AttendanceOverviewQueryDto) =>
    httpClient.get<SchoolAttendanceOverviewBreakdownResponse>(`${BASE_URL}/overview/breakdown`, {
      params,
    }),

  getClassSummary: (classId: string, params: ClassAttendanceSummaryQueryDto) =>
    httpClient.get<ClassAttendanceSummaryResponse>(`${BASE_URL}/classes/${classId}/summary`, {
      params,
    }),

  getClassTrend: (classId: string, params: ClassAttendanceSummaryQueryDto) =>
    httpClient.get<ClassAttendanceTrendResponse>(`${BASE_URL}/classes/${classId}/trend`, {
      params,
    }),

  getClassStudents: (classId: string, params: ClassAttendanceStudentsQueryDto) =>
    httpClient.get<ClassAttendanceStudentsResponse>(`${BASE_URL}/classes/${classId}/students`, {
      params,
    }),

  getStudentSummary: (studentId: string, params: StudentAttendanceSummaryQueryDto) =>
    httpClient.get<StudentAttendanceSummaryResponse>(`${BASE_URL}/students/${studentId}/summary`, {
      params,
    }),

  getStudentTrend: (studentId: string, params: StudentAttendanceSummaryQueryDto) =>
    httpClient.get<StudentAttendanceTrendResponse>(`${BASE_URL}/students/${studentId}/trend`, {
      params,
    }),

  getStudentHistory: (studentId: string, params: StudentAttendanceHistoryQueryDto) =>
    httpClient.get<StudentAttendanceHistoryResponse>(`${BASE_URL}/students/${studentId}/history`, {
      params,
    }),

  getChronicAbsenceRisks: (params: AttendanceRiskListQueryDto) =>
    httpClient.get<AttendanceRiskListResponse>(`${BASE_URL}/risks/chronic-absence`, { params }),

  getRepeatedLatenessRisks: (params: AttendanceRiskListQueryDto) =>
    httpClient.get<AttendanceRiskListResponse>(`${BASE_URL}/risks/repeated-lateness`, { params }),

  getLowAttendanceRisks: (params: AttendanceRiskListQueryDto) =>
    httpClient.get<AttendanceRiskListResponse>(`${BASE_URL}/risks/low-attendance`, { params }),

  getAbsenteeismAlerts: (params: AttendanceRiskListQueryDto) =>
    httpClient.get<AttendanceRiskListResponse>(`${BASE_URL}/risks/absenteeism-alerts`, { params }),

  getDailyMovementSummary: (params: DailyMovementReportQueryDto) =>
    httpClient.get<DailyMovementSummaryResponse>(`${BASE_URL}/daily-movement/summary`, {
      params,
    }),

  getDailyMovementLateArrivals: (params: DailyMovementReportQueryDto) =>
    httpClient.get<DailyMovementLateArrivalsResponse>(
      `${BASE_URL}/daily-movement/late-arrivals`,
      {
        params,
      },
    ),

  getDailyMovementMissingCheckouts: (params: DailyMovementReportQueryDto) =>
    httpClient.get<DailyMovementMissingCheckoutsResponse>(
      `${BASE_URL}/daily-movement/missing-checkouts`,
      {
        params,
      },
    ),

  getDailyMovementExceptions: (params: DailyMovementReportQueryDto) =>
    httpClient.get<DailyMovementExceptionsResponse>(`${BASE_URL}/daily-movement/exceptions`, {
      params,
    }),

  getClassSessionSummary: (params: ClassSessionReportQueryDto) =>
    httpClient.get<ClassSessionSummaryResponse>(`${BASE_URL}/class-sessions/summary`, {
      params,
    }),

  getClassSessionByTimetable: (params: ClassSessionReportQueryDto) =>
    httpClient.get<ClassSessionTimetableResponse>(`${BASE_URL}/class-sessions/by-timetable`, {
      params,
    }),

  getClassSessionMarkingCompletion: (params: ClassSessionReportQueryDto) =>
    httpClient.get<ClassSessionTimetableResponse>(
      `${BASE_URL}/class-sessions/marking-completion`,
      {
        params,
      },
    ),

  getClassSessionStudents: (params: ClassSessionStudentsQueryDto) =>
    httpClient.get<ClassSessionStudentsResponse>(`${BASE_URL}/class-sessions/students`, {
      params,
    }),
};
