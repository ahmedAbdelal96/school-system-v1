import { useQuery } from '@tanstack/react-query';
import { attendanceReportsApi } from '../attendance-reports';
import type {
  AttendanceRiskListQueryDto,
  AttendanceOverviewQueryDto,
  ClassAttendanceStudentsQueryDto,
  ClassAttendanceSummaryQueryDto,
  ClassSessionReportQueryDto,
  ClassSessionStudentsQueryDto,
  DailyMovementReportQueryDto,
  StudentAttendanceHistoryQueryDto,
  StudentAttendanceSummaryQueryDto,
} from '@/types/attendance-reports';

export const attendanceReportKeys = {
  all: ['attendance-reports'] as const,
  overview: {
    all: () => [...attendanceReportKeys.all, 'overview'] as const,
    summary: (filters: AttendanceOverviewQueryDto) =>
      [...attendanceReportKeys.overview.all(), 'summary', filters] as const,
    trend: (filters: AttendanceOverviewQueryDto) =>
      [...attendanceReportKeys.overview.all(), 'trend', filters] as const,
    breakdown: (filters: AttendanceOverviewQueryDto) =>
      [...attendanceReportKeys.overview.all(), 'breakdown', filters] as const,
  },
  classes: {
    all: () => [...attendanceReportKeys.all, 'classes'] as const,
    detail: (classId: string) => [...attendanceReportKeys.classes.all(), classId] as const,
    summary: (classId: string, filters: ClassAttendanceSummaryQueryDto) =>
      [...attendanceReportKeys.classes.detail(classId), 'summary', filters] as const,
    trend: (classId: string, filters: ClassAttendanceSummaryQueryDto) =>
      [...attendanceReportKeys.classes.detail(classId), 'trend', filters] as const,
    students: (classId: string, filters: ClassAttendanceStudentsQueryDto) =>
      [...attendanceReportKeys.classes.detail(classId), 'students', filters] as const,
  },
  students: {
    all: () => [...attendanceReportKeys.all, 'students'] as const,
    detail: (studentId: string) => [...attendanceReportKeys.students.all(), studentId] as const,
    summary: (studentId: string, filters: StudentAttendanceSummaryQueryDto) =>
      [...attendanceReportKeys.students.detail(studentId), 'summary', filters] as const,
    trend: (studentId: string, filters: StudentAttendanceSummaryQueryDto) =>
      [...attendanceReportKeys.students.detail(studentId), 'trend', filters] as const,
    history: (studentId: string, filters: StudentAttendanceHistoryQueryDto) =>
      [...attendanceReportKeys.students.detail(studentId), 'history', filters] as const,
  },
  risks: {
    all: () => [...attendanceReportKeys.all, 'risks'] as const,
    chronicAbsence: (filters: AttendanceRiskListQueryDto) =>
      [...attendanceReportKeys.risks.all(), 'chronic-absence', filters] as const,
    repeatedLateness: (filters: AttendanceRiskListQueryDto) =>
      [...attendanceReportKeys.risks.all(), 'repeated-lateness', filters] as const,
    lowAttendance: (filters: AttendanceRiskListQueryDto) =>
      [...attendanceReportKeys.risks.all(), 'low-attendance', filters] as const,
    absenteeismAlerts: (filters: AttendanceRiskListQueryDto) =>
      [...attendanceReportKeys.risks.all(), 'absenteeism-alerts', filters] as const,
  },
  dailyMovement: {
    all: () => [...attendanceReportKeys.all, 'daily-movement'] as const,
    summary: (filters: DailyMovementReportQueryDto) =>
      [...attendanceReportKeys.dailyMovement.all(), 'summary', filters] as const,
    lateArrivals: (filters: DailyMovementReportQueryDto) =>
      [...attendanceReportKeys.dailyMovement.all(), 'late-arrivals', filters] as const,
    missingCheckouts: (filters: DailyMovementReportQueryDto) =>
      [...attendanceReportKeys.dailyMovement.all(), 'missing-checkouts', filters] as const,
    exceptions: (filters: DailyMovementReportQueryDto) =>
      [...attendanceReportKeys.dailyMovement.all(), 'exceptions', filters] as const,
  },
  classSessions: {
    all: () => [...attendanceReportKeys.all, 'class-sessions'] as const,
    summary: (filters: ClassSessionReportQueryDto) =>
      [...attendanceReportKeys.classSessions.all(), 'summary', filters] as const,
    byTimetable: (filters: ClassSessionReportQueryDto) =>
      [...attendanceReportKeys.classSessions.all(), 'by-timetable', filters] as const,
    markingCompletion: (filters: ClassSessionReportQueryDto) =>
      [...attendanceReportKeys.classSessions.all(), 'marking-completion', filters] as const,
    students: (filters: ClassSessionStudentsQueryDto) =>
      [...attendanceReportKeys.classSessions.all(), 'students', filters] as const,
  },
};

export function useAttendanceOverviewSummary(filters: AttendanceOverviewQueryDto) {
  return useQuery({
    queryKey: attendanceReportKeys.overview.summary(filters),
    queryFn: () => attendanceReportsApi.getOverviewSummary(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useAttendanceOverviewTrend(filters: AttendanceOverviewQueryDto) {
  return useQuery({
    queryKey: attendanceReportKeys.overview.trend(filters),
    queryFn: () => attendanceReportsApi.getOverviewTrend(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useAttendanceOverviewBreakdown(filters: AttendanceOverviewQueryDto) {
  return useQuery({
    queryKey: attendanceReportKeys.overview.breakdown(filters),
    queryFn: () => attendanceReportsApi.getOverviewBreakdown(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useClassAttendanceSummary(
  classId: string,
  filters: ClassAttendanceSummaryQueryDto,
) {
  return useQuery({
    queryKey: attendanceReportKeys.classes.summary(classId, filters),
    queryFn: () => attendanceReportsApi.getClassSummary(classId, filters).then((res) => res.data),
    enabled: Boolean(classId && filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useClassAttendanceTrend(
  classId: string,
  filters: ClassAttendanceSummaryQueryDto,
) {
  return useQuery({
    queryKey: attendanceReportKeys.classes.trend(classId, filters),
    queryFn: () => attendanceReportsApi.getClassTrend(classId, filters).then((res) => res.data),
    enabled: Boolean(classId && filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useClassAttendanceStudents(
  classId: string,
  filters: ClassAttendanceStudentsQueryDto,
) {
  return useQuery({
    queryKey: attendanceReportKeys.classes.students(classId, filters),
    queryFn: () => attendanceReportsApi.getClassStudents(classId, filters).then((res) => res.data),
    enabled: Boolean(classId && filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useStudentAttendanceSummary(
  studentId: string,
  filters: StudentAttendanceSummaryQueryDto,
) {
  return useQuery({
    queryKey: attendanceReportKeys.students.summary(studentId, filters),
    queryFn: () => attendanceReportsApi.getStudentSummary(studentId, filters).then((res) => res.data),
    enabled: Boolean(studentId && filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useStudentAttendanceTrend(
  studentId: string,
  filters: StudentAttendanceSummaryQueryDto,
) {
  return useQuery({
    queryKey: attendanceReportKeys.students.trend(studentId, filters),
    queryFn: () => attendanceReportsApi.getStudentTrend(studentId, filters).then((res) => res.data),
    enabled: Boolean(studentId && filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useStudentAttendanceHistory(
  studentId: string,
  filters: StudentAttendanceHistoryQueryDto,
) {
  return useQuery({
    queryKey: attendanceReportKeys.students.history(studentId, filters),
    queryFn: () => attendanceReportsApi.getStudentHistory(studentId, filters).then((res) => res.data),
    enabled: Boolean(studentId && filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useChronicAbsenceRisks(filters: AttendanceRiskListQueryDto) {
  return useQuery({
    queryKey: attendanceReportKeys.risks.chronicAbsence(filters),
    queryFn: () => attendanceReportsApi.getChronicAbsenceRisks(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useRepeatedLatenessRisks(filters: AttendanceRiskListQueryDto) {
  return useQuery({
    queryKey: attendanceReportKeys.risks.repeatedLateness(filters),
    queryFn: () => attendanceReportsApi.getRepeatedLatenessRisks(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useLowAttendanceRisks(filters: AttendanceRiskListQueryDto) {
  return useQuery({
    queryKey: attendanceReportKeys.risks.lowAttendance(filters),
    queryFn: () => attendanceReportsApi.getLowAttendanceRisks(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useAbsenteeismAlerts(filters: AttendanceRiskListQueryDto) {
  return useQuery({
    queryKey: attendanceReportKeys.risks.absenteeismAlerts(filters),
    queryFn: () => attendanceReportsApi.getAbsenteeismAlerts(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useDailyMovementSummary(filters: DailyMovementReportQueryDto) {
  return useQuery({
    queryKey: attendanceReportKeys.dailyMovement.summary(filters),
    queryFn: () => attendanceReportsApi.getDailyMovementSummary(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useDailyMovementExceptions(filters: DailyMovementReportQueryDto) {
  return useQuery({
    queryKey: attendanceReportKeys.dailyMovement.exceptions(filters),
    queryFn: () => attendanceReportsApi.getDailyMovementExceptions(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useDailyMovementLateArrivals(filters: DailyMovementReportQueryDto) {
  return useQuery({
    queryKey: attendanceReportKeys.dailyMovement.lateArrivals(filters),
    queryFn: () => attendanceReportsApi.getDailyMovementLateArrivals(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useDailyMovementMissingCheckouts(filters: DailyMovementReportQueryDto) {
  return useQuery({
    queryKey: attendanceReportKeys.dailyMovement.missingCheckouts(filters),
    queryFn: () =>
      attendanceReportsApi.getDailyMovementMissingCheckouts(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useClassSessionSummary(filters: ClassSessionReportQueryDto) {
  return useQuery({
    queryKey: attendanceReportKeys.classSessions.summary(filters),
    queryFn: () => attendanceReportsApi.getClassSessionSummary(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useClassSessionByTimetable(filters: ClassSessionReportQueryDto) {
  return useQuery({
    queryKey: attendanceReportKeys.classSessions.byTimetable(filters),
    queryFn: () => attendanceReportsApi.getClassSessionByTimetable(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useClassSessionMarkingCompletion(filters: ClassSessionReportQueryDto) {
  return useQuery({
    queryKey: attendanceReportKeys.classSessions.markingCompletion(filters),
    queryFn: () =>
      attendanceReportsApi.getClassSessionMarkingCompletion(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useClassSessionStudents(filters: ClassSessionStudentsQueryDto) {
  return useQuery({
    queryKey: attendanceReportKeys.classSessions.students(filters),
    queryFn: () => attendanceReportsApi.getClassSessionStudents(filters).then((res) => res.data),
    enabled: Boolean(
      filters.dateFrom && filters.dateTo && filters.timetableId && filters.sessionDate,
    ),
    staleTime: 60_000,
  });
}
