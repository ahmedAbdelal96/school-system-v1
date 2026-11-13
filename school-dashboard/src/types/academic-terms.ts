import type { AcademicLifecycleStatus } from './academic-years';

export interface AcademicTerm {
  id: string;
  schoolId: string;
  academicYearId: string;
  name: string;
  nameAr?: string;
  startDate: string; // ISO Date
  endDate: string; // ISO Date
  status?: AcademicLifecycleStatus | string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAcademicTermDTO {
  schoolId: string;
  academicYearId: string;
  name: string;
  nameAr?: string;
  startDate: Date;
  endDate: Date;
  status?: AcademicLifecycleStatus;
}

export interface UpdateAcademicTermDTO {
  name?: string;
  nameAr?: string;
  startDate?: Date;
  endDate?: Date;
  status?: AcademicLifecycleStatus;
}
