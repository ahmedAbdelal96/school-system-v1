export type StudentAdmissionStatus = 'draft' | 'pending_documents' | 'enrolled' | 'withdrawn' | 'graduated';

export interface StudentAdmissionGuardian {
  parentId?: string;
  create?: { fullName: string; nameAr?: string; email: string; phone?: string };
  relationship?: string;
  isPrimary?: boolean;
}

export interface CreateStudentAdmissionDto {
  fullName: string;
  nameAr?: string;
  email?: string;
  phone?: string;
  birthDate?: string;
  gender?: string;
  nationality?: string;
  address?: string;
  nationalId?: string;
  admissionNumber?: string;
  academicYearId?: string;
  gradeLevelId?: string;
  classId?: string;
  admissionStatus?: StudentAdmissionStatus;
  admissionKey?: string;
  guardians?: StudentAdmissionGuardian[];
}

export interface StudentAdmissionResponse {
  student: { id: string; userId: string; admissionStatus: StudentAdmissionStatus };
  idempotent: boolean;
}
