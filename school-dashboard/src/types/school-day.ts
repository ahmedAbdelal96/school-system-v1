/**
 * "School day" overview contract: GET /dashboard/today.
 * Every section may be null when the caller's role may not see it;
 * null sections are hidden, never rendered as invented zeros.
 */

export interface TodayAttendance {
  present: number;
  absent: number;
  late: number;
  excused: number;
  ratePercent: number | null;
  unrecordedSections: Array<{ id: string; name: string }>;
  unexcusedAbsent: Array<{ studentId: string; name: string; sectionName: string | null }>;
}

export interface TodayFinance {
  todayCollected: number;
  monthCollected: number;
  overdueTotal: number;
  overdueCount: number;
  dueThisWeek: number;
  monthExpenses: number;
  monthExpensesLabelAr?: string;
  monthPayroll: number;
  monthPayrollLabelAr?: string;
  monthCafeteria?: number;
  monthPurchases?: number;
  monthNet: number;
  monthNetLabelAr?: string;
  topOverdue: Array<{ studentId: string; name: string; amount: number; dueDate: string | null }>;
}

export interface TodayTimetable {
  sectionsTotal: number;
  sectionsComplete: number;
  completenessPercent: number | null;
  incompleteSections: Array<{ id: string; name: string; missingPeriods: number }>;
  overloadedTeachers: Array<{ teacherId: string; name: string; periods: number; cap: number }>;
  subjectsWithoutTeacher: number;
}

export interface TodayResults {
  weakestSubjects: Array<{ subjectId: string; name: string; averagePercent: number; students: number }>;
  weakestSections: Array<{ sectionId: string; name: string; averagePercent: number; students: number }>;
  missingGrades: number;
  belowPassStudents: number;
}

export interface TodayUpcomingItem {
  id: string;
  type: string;
  title: string;
  startsAt: string;
  registered: number | null;
  capacity: number | null;
}

export interface TodayClinic {
  todayVisits: number;
  openFollowUps: Array<{ studentId: string; name: string; reason: string | null; date: string | null }>;
}

export interface TodayLibrary {
  overdueLoans: number;
  dueToday: number;
  longestOverdueDays: number | null;
  topOverdue: Array<{ studentId: string; name: string; bookTitle: string; daysLate: number }>;
}

export interface TodayComplaints {
  open: number;
  urgentUnassigned: number | null;
  oldest: Array<{ id: string; title: string; studentName: string | null; ageDays: number; priority: string | null }>;
}

export interface TodayAdmission {
  pendingPlacement: number | null;
  seatsAvailable: number | null;
  byGrade: Array<{ gradeId: string; name: string; capacity: number | null; enrolled: number; available: number | null }>;
}

export interface TodayMessaging {
  failedLast7Days: number;
  recentFailed: Array<{ parentName: string; channel: string | null; at: string; reason: string | null }>;
}

export interface DashboardToday {
  date: string;
  currency: string | null;
  attendance: TodayAttendance | null;
  finance: TodayFinance | null;
  timetable: TodayTimetable | null;
  results: TodayResults | null;
  upcoming: TodayUpcomingItem[] | null;
  clinic: TodayClinic | null;
  library: TodayLibrary | null;
  complaints: TodayComplaints | null;
  admission: TodayAdmission | null;
  messaging: TodayMessaging | null;
}

export type SchoolDaySectionKey =
  | 'attendance'
  | 'finance'
  | 'timetable'
  | 'results'
  | 'upcoming'
  | 'clinic'
  | 'library'
  | 'complaints'
  | 'admission'
  | 'messaging';
