/**
 * Parent Dashboard Types
 * Definitions matching backend DTOs from nestjs-school-api-v1/src/modules/parents/services/dashboard/
 */

import { AttendanceStatus, AttendanceLocationType } from './school';

// ============================================
// OVERVIEW TYPES
// ============================================

export interface ChildOverview {
  studentId: string;
  studentCode: string;
  studentName: string;
  studentNameAr: string | null;
  avatar: string | null;
  studentEmail: string | null;
  studentPhone: string | null;
  className: string | null;
  classNameAr: string | null;
  gradeLevelName: string | null;
  gradeLevelNameAr: string | null;
  relationship: string | null;
  status: string;
  // Statistics
  attendanceRate: number;
  averageGrade: number | null;
  pendingHomework: number;
  upcomingExams: number;
  // Last attendance
  lastAttendance: {
    date: string;
    status: string;
  } | null;
  // Bus status
  busStatus: {
    isOnBus: boolean;
    routeName: string | null;
    lastCheckIn: string | null;
  } | null;
}

export interface ChildrenOverviewResponse {
  parentName: string;
  parentNameAr: string | null;
  totalChildren: number;
  children: ChildOverview[];
}

// ============================================
// GRADES TYPES
// ============================================

export interface ChildGrade {
  id: string;
  subjectName: string;
  subjectNameAr: string | null;
  examName: string | null;
  examType: string | null;
  score: number;
  maxScore: number;
  percentage: number;
  gradeLabel: string | null;
  gpa: number | null;
  teacherName: string | null;
  date: string;
  status: string;
  remarks: string | null;
}

export interface ChildGradesSummary {
  studentId: string;
  studentName: string;
  totalGrades: number;
  averageScore: number;
  averagePercentage: number;
  gpa: number | null;
  bySubject: {
    subjectId: string;
    subjectName: string;
    subjectNameAr: string | null;
    gradesCount: number;
    averageScore: number;
    averagePercentage: number;
  }[];
  recentGrades: ChildGrade[];
}

export interface ChildGradesResponse {
  data: ChildGrade[];
  total: number;
  page: number;
  limit: number;
  summary: {
    averageScore: number;
    averagePercentage: number;
    highestScore: number;
    lowestScore: number;
  } | null;
}

// ============================================
// ATTENDANCE TYPES
// ============================================

export interface ChildAttendanceRecord {
  id: string;
  date: string;
  status: AttendanceStatus;
  checkIn: string | null;
  checkOut: string | null;
  duration: number | null; // in minutes
  location: AttendanceLocationType;
  remarks: string | null;
}

export interface ChildAttendanceSummary {
  totalDays: number;
  presentDays: number;
  absentDays: number;
  lateDays: number;
  excusedDays: number;
  attendanceRate: number;
}

export interface ChildAttendanceResponse {
  records: ChildAttendanceRecord[];
  total: number;
  page: number;
  limit: number;
  summary: ChildAttendanceSummary;
}

export interface MonthlyAttendance {
  month: number; // 0-11 or 1-12 depending on backend, usually JS month index
  year: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
  total: number;
}
