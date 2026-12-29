/**
 * Medical Records Types
 * Contract: nestjs-school-api-v1/src/modules/medicalRecords
 */

export interface MedicalRecordStudent {
  id: string;
  studentCode?: string;
  fullName: string;
  nameAr?: string;
  avatar?: string;
  gradeLevel?: { name: string; nameAr?: string };
  class?: { name: string; nameAr?: string };
}

export interface MedicalRecordEntity {
  id: string;
  studentId: string;
  schoolId: string;
  diagnosis: string;
  treatment?: string;
  doctorName?: string;
  doctorNameAr?: string;
  date: string; // ISO date string
  createdAt: string;
  updatedAt: string;
  student?: MedicalRecordStudent;
}

export interface PaginatedMedicalRecordsResponse {
  data: MedicalRecordEntity[];
  page: number;
  limit: number;
  totalPages: number;
  totalItems: number;
}

export interface MedicalStatsEntity {
  totalRecords: number;
  studentsWithRecords: number;
  recordsThisMonth: number;
  commonDiagnoses: { diagnosis: string; count: number }[];
  emergencyCases: number | null;
}

export interface StudentMedicalSummaryEntity {
  studentId: string;
  studentName: string;
  totalRecords: number;
  lastVisitDate?: string;
  chronicConditions: string[] | null;
  currentMedications: string[] | null;
  emergencyInfo: {
    bloodType?: string;
    allergies?: string[];
    emergencyContact?: {
      name?: string;
      phone?: string;
      relation?: string;
    };
  } | null;
}

// ─── DTOs ──────────────────────────────────────────────────────────────────

export interface CreateMedicalRecordDto {
  studentId: string;
  diagnosis: string;
  treatment?: string;
  doctorName?: string;
  doctorNameAr?: string;
  date?: string; // ISO date; backend defaults to today
}

export interface UpdateMedicalRecordDto {
  diagnosis?: string;
  treatment?: string;
  doctorName?: string;
  doctorNameAr?: string;
  date?: string;
}

export interface QueryMedicalRecordsDto {
  page?: number;
  limit?: number;
  sortBy?: 'date' | 'createdAt' | 'diagnosis' | 'doctorName';
  sortOrder?: 'asc' | 'desc';
  studentId?: string;
  search?: string;
  doctorName?: string;
  startDate?: string;
  endDate?: string;
  includeStudent?: boolean;
}
