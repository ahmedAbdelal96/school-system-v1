/**
 * Dashboard & Academic Calendar Types
 * Based on backend DTOs and Entities
 */

// ============================================
// ENUMS
// ============================================

export enum CalendarEventType {
  Holiday = 'Holiday',
  Exam = 'Exam',
  Event = 'Event',
  Activity = 'Activity',
  Meeting = 'Meeting',
}

// ============================================
// DTOs & ENTITIES
// ============================================

export interface CreateAcademicCalendarDto {
  academicYearId?: string;
  eventType: CalendarEventType;
  title: string;
  titleAr?: string;
  description?: string;
  startDate: string; // ISO Date
  endDate?: string; // ISO Date
  isRecurring?: boolean;
  recurringRule?: string;
  color?: string;
}

export interface UpdateAcademicCalendarDto extends Partial<CreateAcademicCalendarDto> {}

export interface QueryAcademicCalendarDto {
  academicYearId?: string;
  eventType?: CalendarEventType;
  dateFrom?: string;
  dateTo?: string;
  recurringOnly?: boolean;
  search?: string;
  page?: number;
  limit?: number;
}

export interface AcademicCalendarEvent {
  id: string;
  schoolId?: string;
  academicYearId?: string;
  eventType: CalendarEventType;
  title: string;
  titleAr?: string;
  description?: string;
  startDate: string;
  endDate?: string;
  isRecurring: boolean;
  recurringRule?: string;
  color?: string;
  createdAt?: string;
  updatedAt?: string;
  academicYearName?: string;
  academicYearNameAr?: string;
}

export interface CalendarStats {
  totalEvents: number;
  holidaysCount: number;
  examsCount: number;
  activitiesCount: number;
  meetingsCount: number;
  totalHolidayDays: number;
  upcomingEventsCount: number;
  monthlyBreakdown: Record<string, number>;
}

export interface DashboardStats {
  schoolId: string;
  stats: {
    totalStudents: number;
    totalTeachers: number;
    totalClasses: number;
    totalUsers: number;
  };
}

// ============================================
// EXECUTIVE DASHBOARD TYPES
// ============================================

export interface ExecutiveSchoolHeader {
  schoolId: string;
  schoolName: string;
  schoolNameAr?: string;
  academicYearName: string;
  academicYearNameAr?: string;
  termName: string;
  termNameAr?: string;
  currentDateIso: string;
  criticalAlertsCount: number;
}

export interface ExecutiveKpiStudents {
  totalActive: number;
  newAdmissionsThisMonth: number;
  pendingPlacement: number | null;
  totalInactive: number;
}

export interface ExecutiveKpiAttendance {
  todayAttendanceRate: number | null;
  absencesToday: number;
  lateToday: number;
  truancyAlertsCount: number;
}

export interface ExecutiveKpiAcademic {
  averageGrade: number | null;
  passingRate: number | null;
  studentsAbove90: number;
  studentsBelow60: number;
}

export interface ExecutiveKpiFinance {
  totalBilled: number;
  totalCollected: number;
  outstandingBalance: number;
  collectionRate: number | null;
  overdueFees: number;
  currency: string;
  isMasked: boolean;
}

export interface ExecutiveKpis {
  students: ExecutiveKpiStudents;
  attendance: ExecutiveKpiAttendance;
  academic: ExecutiveKpiAcademic;
  finance: ExecutiveKpiFinance;
}

export interface MonthlyCollectionItem {
  month: string;
  billed: number;
  collected: number;
  collectionRate: number | null;
}

export interface OverdueAging {
  under30Days: number;
  between30And60Days: number;
  over60Days: number;
}

export interface ExecutiveFinancialIntelligence {
  billedVsCollectedMonthly: MonthlyCollectionItem[];
  overdueAging: OverdueAging;
  dayCloseStatus: 'RECONCILED' | 'PENDING' | 'DISCREPANCY' | null;
}

export interface GradeLevelAcademicItem {
  gradeLevelId: string;
  gradeLevelName: string;
  averageScore: number;
  studentCount: number;
}

export interface GradeDistributionCurve {
  excellent: number;
  veryGood: number;
  good: number;
  needsSupport: number;
}

export interface ExecutiveAcademicIntelligence {
  byGradeLevel: GradeLevelAcademicItem[];
  gradeDistribution: GradeDistributionCurve;
}

export interface UpcomingCalendarEventItem {
  id: string;
  title: string;
  titleAr?: string;
  eventType: string;
  startDate: string;
}

export interface ExecutiveOperationalTelemetry {
  totalClasses: number;
  averageClassSize: number | null;
  totalTeachers: number;
  studentTeacherRatio: number | null;
  upcomingCalendarEvents: UpcomingCalendarEventItem[];
}

export interface ExecutiveRiskAlert {
  id: string;
  category: 'FINANCIAL' | 'ATTENDANCE' | 'ACADEMIC' | 'OPERATIONAL';
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  title: string;
  titleAr: string;
  message: string;
  messageAr: string;
  actionUrl: string;
  actionLabel: string;
  actionLabelAr: string;
}

export interface ExecutiveDashboardData {
  schoolHeader: ExecutiveSchoolHeader;
  kpis: ExecutiveKpis;
  financialIntelligence: ExecutiveFinancialIntelligence;
  academicIntelligence: ExecutiveAcademicIntelligence;
  operationalTelemetry: ExecutiveOperationalTelemetry;
  riskCenterAlerts: ExecutiveRiskAlert[];
}
