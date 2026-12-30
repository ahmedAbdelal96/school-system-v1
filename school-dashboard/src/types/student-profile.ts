/**
 * Student file "from day one" contract:
 * - GET /students/:id/profile360?academicYearId=
 * - GET /students/:id/timeline-v2?cursor=&limit=50&domain=&academicYearId=
 * - PUT /students/:id/health-profile
 * Null card values mean "no permission or no data" and must be shown
 * honestly (dash), never as an invented zero.
 */

export interface StudentProfile360Student {
  id: string;
  name: string;
  nameAr: string | null;
  code: string | null;
  status: string | null;
  admissionDate: string | null;
  admissionNumber: string | null;
  photoUrl: string | null;
  sectionName: string | null;
  gradeName: string | null;
  academicYearName: string | null;
  parentName: string | null;
  parentPhone: string | null;
}

export interface StudentProfile360Year {
  id: string;
  name: string;
  isCurrent: boolean;
}

export interface StudentProfile360Cards {
  attendancePercent: number | null;
  absentDays: number | null;
  unexcusedDays: number | null;
  averagePercent: number | null;
  weakestSubject: string | null;
  dueTotal: number | null;
  overdueTotal: number | null;
  nextInstallment: { amount: number; dueDate: string } | null;
  activeLoans: number | null;
  overdueLoans: number | null;
}

export interface StudentProfile360Alert {
  type: string;
  title: string;
  detail: string | null;
  date: string | null;
}

export interface StudentHealthProfile {
  bloodType: string | null;
  allergies: string | null;
  chronicConditions: string | null;
  medications: string | null;
  notes: string | null;
  updatedAt: string | null;
}

export interface StudentProfile360 {
  student: StudentProfile360Student;
  yearsInSchool: number | null;
  years: StudentProfile360Year[];
  scope: string | null;
  cards: StudentProfile360Cards;
  alerts: StudentProfile360Alert[];
  healthProfile: StudentHealthProfile | null;
}

export interface StudentTimelineV2Item {
  id: string;
  domain: string;
  type: string;
  at: string;
  title: string;
  detail: string | null;
  academicYearId: string | null;
}

export interface StudentTimelineV2Page {
  items: StudentTimelineV2Item[];
  nextCursor: string | null;
  total: number;
}

export interface UpdateStudentHealthProfileDto {
  bloodType?: string | null;
  allergies?: string | null;
  chronicConditions?: string | null;
  medications?: string | null;
  notes?: string | null;
}
