/**
 * Assessment policy / grade matrix / results / certificates / control room.
 * Shapes follow the backend contract for the `/assessment` module exactly;
 * optional fields tolerate the server omitting display-only data.
 */

export interface PolicyComponent {
  id?: string;
  name: string;
  nameAr?: string | null;
  maxScore: number;
  weight: number;
  displayOrder?: number;
  sourceType?: string | null;
}

export interface PolicyBand {
  id?: string;
  labelAr: string;
  label?: string | null;
  minPercent: number;
  maxPercent: number;
}

export interface AssessmentPolicy {
  id: string;
  name: string;
  academicYearId: string;
  termId: string;
  gradeLevelId: string;
  version?: number;
  status?: string;
  passPercent: number;
  secondRoundMaxFailed: number;
  components: PolicyComponent[];
  bands: PolicyBand[];
}

export interface PolicyTemplate {
  key: string;
  nameAr: string;
  name?: string | null;
  passPercent: number;
  secondRoundMaxFailed: number;
  components: PolicyComponent[];
  bands: PolicyBand[];
}

export interface SavePolicyPayload {
  name: string;
  academicYearId: string;
  termId: string;
  gradeLevelId: string;
  status?: string;
  version?: number;
  passPercent: number;
  secondRoundMaxFailed: number;
  components: PolicyComponent[];
  bands: PolicyBand[];
}

export interface MatrixStudent {
  id: string;
  name: string;
  code?: string | null;
}

export interface MatrixGrade {
  studentId: string;
  componentId: string;
  score: number | null;
  isAbsent: boolean;
  status?: string;
}

export interface MatrixComponentStats {
  componentId: string;
  average: number | null;
  highest: number | null;
  lowest: number | null;
  passRatePercent: number | null;
  missingCount: number;
  absentCount: number;
}

export interface GradeMatrix {
  policy: AssessmentPolicy | null;
  classInfo: { id: string; name?: string; nameAr?: string | null } | null;
  subject: { id: string; name?: string; nameAr?: string | null } | null;
  students: MatrixStudent[];
  components: PolicyComponent[];
  grades: MatrixGrade[];
  stats: { perComponent: MatrixComponentStats[] };
}

export interface MatrixEntryPayload {
  studentId: string;
  componentId: string;
  score: number | null;
  isAbsent: boolean;
}

export interface MatrixContext {
  classId: string;
  subjectId: string;
  academicYearId: string;
  termId: string;
}

export interface SubmitMatrixResult {
  submitted: boolean;
  missingCount: number;
  missing: Array<{ studentName: string; componentName: string }>;
}

export interface ResultSubject {
  subjectId: string;
  name?: string;
  nameAr?: string | null;
  total: number | null;
  maxTotal: number | null;
  percent: number | null;
  band: string | null;
  passed: boolean | null;
  countsInTotal: boolean;
  missingComponents: string[];
}

export interface ResultStudent {
  studentId: string;
  name: string;
  code?: string | null;
  subjects: ResultSubject[];
  total: number | null;
  maxTotal: number | null;
  percent: number | null;
  band: string | null;
  rank: number | null;
  status: string;
  failedSubjects: string[];
}

export interface ClassResults {
  students: ResultStudent[];
  summary: {
    studentsCount: number;
    passCount: number;
    secondRoundCount: number;
    failCount: number;
    incompleteCount: number;
    averagePercent: number | null;
  };
  missing: Array<{
    studentName: string;
    subjectName: string;
    componentName: string;
  }>;
}

export interface CertificateSummary {
  id: string;
  studentId: string;
  studentName: string;
  version: number;
  percent: number | null;
  band: string | null;
  status: string;
}

export interface PublishCertificatesResult {
  created: number;
  certificates: CertificateSummary[];
}

export interface CertificateSubject {
  name?: string;
  nameAr?: string | null;
  total: number | null;
  maxTotal: number | null;
  percent: number | null;
  band: string | null;
  passed: boolean | null;
  countsInTotal: boolean;
}

export interface CertificateDetail {
  id: string;
  version: number;
  publishedAt?: string | null;
  school: { name?: string; nameAr?: string | null; logoUrl?: string | null };
  student: { name: string; code?: string | null };
  className?: string | null;
  gradeLevelName?: string | null;
  academicYearName?: string | null;
  termName?: string | null;
  subjects: CertificateSubject[];
  total: number | null;
  maxTotal: number | null;
  percent: number | null;
  band: string | null;
  rank: number | null;
  status: string;
}

export interface ControlBatch {
  id: string;
  classId?: string;
  subjectId?: string;
  examId?: string | null;
  componentId?: string | null;
  academicYearId?: string;
  termId?: string;
  maxGrace?: number | null;
  graceMax?: number | null;
  passMark?: number | null;
  passScore?: number | null;
  maxScore?: number | null;
  status?: string;
  className?: string | null;
  subjectName?: string | null;
  examName?: string | null;
  componentName?: string | null;
  createdAt?: string | null;
  [key: string]: unknown;
}

export interface ControlEntry {
  id: string;
  secretNumber: string;
  firstScore: number | null;
  secondScore: number | null;
  finalScore: number | null;
  status?: string;
  graceApplied: number; // كم الرأفة المطبقة بالدرجات (0 = لا رأفة)
  note?: string | null;
}

export interface ControlBatchDetail {
  batch: ControlBatch;
  entries: ControlEntry[];
}

export interface CreateControlBatchPayload {
  classId: string;
  subjectId: string;
  examId?: string;
  componentId?: string;
  academicYearId: string;
  termId: string;
  maxGrace: number;
}
