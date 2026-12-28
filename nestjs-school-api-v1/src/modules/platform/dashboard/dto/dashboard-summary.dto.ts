import { ApiProperty } from '@nestjs/swagger';

export class DashboardSummaryDto {
  @ApiProperty({ example: 1250, description: 'Total number of students' })
  totalStudents: number;

  @ApiProperty({ example: 120, description: 'Total number of teachers' })
  totalTeachers: number;
}

export class ExecutiveSchoolHeaderDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000', description: 'School UUID' })
  schoolId: string;

  @ApiProperty({ example: 'Al-Rowad International Academy', description: 'School name in English' })
  schoolName: string;

  @ApiProperty({ example: 'أكاديمية الرواد الدولية', required: false, description: 'School name in Arabic' })
  schoolNameAr?: string;

  @ApiProperty({ example: '2025-2026', description: 'Active Academic Year' })
  academicYearName: string;

  @ApiProperty({ example: 'العام الدراسي 2025-2026', required: false })
  academicYearNameAr?: string;

  @ApiProperty({ example: 'Term 1 (Fall)', description: 'Current Term' })
  termName: string;

  @ApiProperty({ example: 'الفصل الدراسي الأول', required: false })
  termNameAr?: string;

  @ApiProperty({ example: '2026-09-27T08:00:00Z', description: 'ISO date' })
  currentDateIso: string;

  @ApiProperty({ example: 4, description: 'Total critical / warning alerts count' })
  criticalAlertsCount: number;
}

export class ExecutiveKpiStudentsDto {
  @ApiProperty({ example: 1248, description: 'Total active students' })
  totalActive: number;

  @ApiProperty({ example: 24, description: 'New enrollments this month' })
  newAdmissionsThisMonth: number;

  @ApiProperty({ example: 8, nullable: true, description: 'Pending placement records in the current academic year; null if no year is selected' })
  pendingPlacement: number | null;

  @ApiProperty({ example: 14, description: 'Total inactive or withdrawn students' })
  totalInactive: number;
}

export class ExecutiveKpiAttendanceDto {
  @ApiProperty({ example: 94.2, nullable: true, description: 'Percentage of marked attendance; null if no records are marked' })
  todayAttendanceRate: number | null;

  @ApiProperty({ example: 42, description: 'Absences recorded today' })
  absencesToday: number;

  @ApiProperty({ example: 11, description: 'Late arrivals recorded today' })
  lateToday: number;

  @ApiProperty({ example: 6, description: 'Students with chronic truancy risk' })
  truancyAlertsCount: number;
}

export class ExecutiveKpiAcademicDto {
  @ApiProperty({ example: 86.4, nullable: true, description: 'Unweighted mean of recorded grade percentages, or null if none are available' })
  averageGrade: number | null;

  @ApiProperty({ example: 94.8, nullable: true, description: 'Share of recorded grade percentages at or above 50, or null if none are available; not a school-specific passing rule' })
  passingRate: number | null;

  @ApiProperty({ example: 312, description: 'High achievers (>= 90%)' })
  studentsAbove90: number;

  @ApiProperty({ example: 28, description: 'At-risk students (< 60%)' })
  studentsBelow60: number;
}

export class ExecutiveKpiFinanceDto {
  @ApiProperty({ example: 9200000, description: 'Total billed invoice amount' })
  totalBilled: number;

  @ApiProperty({ example: 8420000, description: 'Total revenue collected' })
  totalCollected: number;

  @ApiProperty({ example: 780000, description: 'Outstanding pending balance' })
  outstandingBalance: number;

  @ApiProperty({ example: 91.5, nullable: true, description: 'Collection percentage, or null if nothing is billed' })
  collectionRate: number | null;

  @ApiProperty({ example: 190000, description: 'Overdue balance amount' })
  overdueFees: number;

  @ApiProperty({ example: 'SAR', description: 'School currency' })
  currency: string;

  @ApiProperty({ example: false, description: 'Whether values are masked for non-finance roles' })
  isMasked: boolean;
}

export class ExecutiveKpisDto {
  @ApiProperty({ type: ExecutiveKpiStudentsDto })
  students: ExecutiveKpiStudentsDto;

  @ApiProperty({ type: ExecutiveKpiAttendanceDto })
  attendance: ExecutiveKpiAttendanceDto;

  @ApiProperty({ type: ExecutiveKpiAcademicDto })
  academic: ExecutiveKpiAcademicDto;

  @ApiProperty({ type: ExecutiveKpiFinanceDto })
  finance: ExecutiveKpiFinanceDto;
}

export class MonthlyCollectionItemDto {
  @ApiProperty({ example: 'Sep', description: 'Month name' })
  month: string;

  @ApiProperty({ example: 1500000, description: 'Billed amount' })
  billed: number;

  @ApiProperty({ example: 1350000, description: 'Collected amount' })
  collected: number;

  @ApiProperty({ example: 90, nullable: true, description: 'Paid proportion of these invoices; null when billed total is zero' })
  collectionRate: number | null;
}

export class OverdueAgingDto {
  @ApiProperty({ example: 95000, description: 'Overdue under 30 days' })
  under30Days: number;

  @ApiProperty({ example: 60000, description: 'Overdue between 30 and 60 days' })
  between30And60Days: number;

  @ApiProperty({ example: 35000, description: 'Overdue over 60 days' })
  over60Days: number;
}

export class ExecutiveFinancialIntelligenceDto {
  @ApiProperty({ type: [MonthlyCollectionItemDto] })
  billedVsCollectedMonthly: MonthlyCollectionItemDto[];

  @ApiProperty({ type: OverdueAgingDto })
  overdueAging: OverdueAgingDto;

  @ApiProperty({
    enum: ['RECONCILED', 'PENDING', 'DISCREPANCY'],
    nullable: true,
    example: null,
    description: 'Reconciliation status; null until an authoritative status is available',
  })
  dayCloseStatus: 'RECONCILED' | 'PENDING' | 'DISCREPANCY' | null;
}

export class GradeLevelAcademicItemDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  gradeLevelId: string;

  @ApiProperty({ example: 'Grade 10' })
  gradeLevelName: string;

  @ApiProperty({ example: 87.2 })
  averageScore: number;

  @ApiProperty({ example: 140 })
  studentCount: number;
}

export class GradeDistributionCurveDto {
  @ApiProperty({ example: 280, description: 'Score >= 90' })
  excellent: number;

  @ApiProperty({ example: 520, description: 'Score 80-89' })
  veryGood: number;

  @ApiProperty({ example: 340, description: 'Score 65-79' })
  good: number;

  @ApiProperty({ example: 108, description: 'Score < 65' })
  needsSupport: number;
}

export class ExecutiveAcademicIntelligenceDto {
  @ApiProperty({ type: [GradeLevelAcademicItemDto] })
  byGradeLevel: GradeLevelAcademicItemDto[];

  @ApiProperty({ type: GradeDistributionCurveDto })
  gradeDistribution: GradeDistributionCurveDto;
}

export class UpcomingCalendarEventDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  id: string;

  @ApiProperty({ example: 'Midterm Assessments Week' })
  title: string;

  @ApiProperty({ example: 'أسبوع اختبارات منتصف الفصل', required: false })
  titleAr?: string;

  @ApiProperty({ example: 'Exam' })
  eventType: string;

  @ApiProperty({ example: '2026-10-15' })
  startDate: string;
}

export class ExecutiveOperationalTelemetryDto {
  @ApiProperty({ example: 42, description: 'Total active class sections' })
  totalClasses: number;

  @ApiProperty({ example: 28, nullable: true, description: 'Average students per class, or null if there are no classes' })
  averageClassSize: number | null;

  @ApiProperty({ example: 84, description: 'Total active faculty teachers' })
  totalTeachers: number;

  @ApiProperty({ example: 15, nullable: true, description: 'Student-to-teacher ratio, or null if there are no teachers' })
  studentTeacherRatio: number | null;

  @ApiProperty({ type: [UpcomingCalendarEventDto] })
  upcomingCalendarEvents: UpcomingCalendarEventDto[];
}

export class ExecutiveRiskAlertDto {
  @ApiProperty({ example: 'risk-fin-1' })
  id: string;

  @ApiProperty({
    enum: ['FINANCIAL', 'ATTENDANCE', 'ACADEMIC', 'OPERATIONAL'],
    example: 'FINANCIAL',
  })
  category: 'FINANCIAL' | 'ATTENDANCE' | 'ACADEMIC' | 'OPERATIONAL';

  @ApiProperty({
    enum: ['CRITICAL', 'WARNING', 'INFO'],
    example: 'CRITICAL',
  })
  severity: 'CRITICAL' | 'WARNING' | 'INFO';

  @ApiProperty({ example: 'High Overdue Balance Cohort' })
  title: string;

  @ApiProperty({ example: 'تراكم رسوم متأخرة تجاوزت 60 يوماً' })
  titleAr: string;

  @ApiProperty({ example: '35,000 SAR in tuition invoices overdue > 60 days' })
  message: string;

  @ApiProperty({ example: 'رسوم دراسية متأخرة بقيمة 35,000 ر.س تجاوزت 60 يوماً' })
  messageAr: string;

  @ApiProperty({ example: '/admin/fees/invoices' })
  actionUrl: string;

  @ApiProperty({ example: 'Review Invoices' })
  actionLabel: string;

  @ApiProperty({ example: 'مراجعة الفواتير' })
  actionLabelAr: string;
}

export class ExecutiveDashboardDto {
  @ApiProperty({ type: ExecutiveSchoolHeaderDto })
  schoolHeader: ExecutiveSchoolHeaderDto;

  @ApiProperty({ type: ExecutiveKpisDto })
  kpis: ExecutiveKpisDto;

  @ApiProperty({ type: ExecutiveFinancialIntelligenceDto })
  financialIntelligence: ExecutiveFinancialIntelligenceDto;

  @ApiProperty({ type: ExecutiveAcademicIntelligenceDto })
  academicIntelligence: ExecutiveAcademicIntelligenceDto;

  @ApiProperty({ type: ExecutiveOperationalTelemetryDto })
  operationalTelemetry: ExecutiveOperationalTelemetryDto;

  @ApiProperty({ type: [ExecutiveRiskAlertDto] })
  riskCenterAlerts: ExecutiveRiskAlertDto[];
}
