import httpClient from './http-client';

export interface PendingPlacementStudent {
  id: string;
  studentId: string;
  schoolId: string;
  academicYearId: string;
  gradeLevelId: string;
  classId: string | null;
  placementStatus: 'pending' | 'assigned';
  createdAt: string;
  students: {
    id: string;
    studentCode: string;
    admissionNumber?: string;
    gender?: string;
    users?: {
      id: string;
      fullName: string;
      nameAr?: string;
    };
  };
}

export interface PendingPlacementResponse {
  data: PendingPlacementStudent[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
  };
}

export interface PlacementClass {
  id: string;
  schoolId: string;
  gradeLevelId: string;
  name: string;
  maxStudents: number | null;
  occupancy: number;
  remainingSeats: number | null;
}

export interface StudentEnrollmentDetails {
  id: string;
  studentId: string;
  schoolId: string;
  academicYearId: string;
  gradeLevelId: string;
  classId: string | null;
  placementStatus: 'pending' | 'assigned';
  students?: {
    id: string;
    users?: {
      id: string;
      fullName: string;
      nameAr?: string;
    };
  };
  academicYears?: {
    id: string;
    name: string;
    nameAr?: string;
    startDate: string;
    endDate: string;
  };
  gradeLevels?: {
    id: string;
    name: string;
    nameAr?: string;
  };
  classes?: {
    id: string;
    name: string;
    maxStudents: number | null;
  };
}

export interface StudentPlacementHistoryItem {
  id: string;
  studentId: string;
  schoolId: string;
  academicYearId: string;
  action: 'assign' | 'move' | 'remove';
  previousClassId: string | null;
  newClassId: string | null;
  effectiveDate: string;
  reason: string | null;
  actorId: string | null;
  createdAt: string;
  previousClasses?: {
    id: string;
    name: string;
  } | null;
  newClasses?: {
    id: string;
    name: string;
  } | null;
  actors?: {
    id: string;
    fullName: string;
  } | null;
}

export interface StudentPlacementContextDto {
  academicYearId: string;
  gradeLevelId: string;
}

export interface AssignStudentPlacementDto extends StudentPlacementContextDto {
  studentId: string;
  classId: string;
  effectiveDate?: string;
  reason?: string;
}

export interface MoveStudentPlacementDto extends StudentPlacementContextDto {
  studentId: string;
  classId: string;
  effectiveDate: string;
  reason: string;
}

export interface RemoveStudentPlacementDto extends StudentPlacementContextDto {
  studentId: string;
  effectiveDate: string;
  reason: string;
}

export interface BulkAssignStudentPlacementDto extends StudentPlacementContextDto {
  studentIds: string[];
  classId: string;
  effectiveDate?: string;
  reason?: string;
}

export async function getPendingPlacements(
  academicYearId: string,
  gradeLevelId: string,
  page = 1,
  limit = 50
): Promise<PendingPlacementResponse> {
  const response = await httpClient.get<PendingPlacementResponse>('/student-placements/pending', {
    params: { academicYearId, gradeLevelId, page, limit },
  });
  return response.data;
}

export async function getPlacementClasses(
  academicYearId: string,
  gradeLevelId: string
): Promise<PlacementClass[]> {
  const response = await httpClient.get<PlacementClass[]>('/student-placements/classes', {
    params: { academicYearId, gradeLevelId },
  });
  return response.data;
}

export async function getStudentEnrollment(
  studentId: string,
  academicYearId: string
): Promise<StudentEnrollmentDetails | null> {
  const response = await httpClient.get<StudentEnrollmentDetails>(
    `/student-placements/students/${studentId}`,
    {
      params: { academicYearId },
    }
  );
  return response.data;
}

export async function getStudentPlacementHistory(
  studentId: string,
  academicYearId: string
): Promise<StudentPlacementHistoryItem[]> {
  const response = await httpClient.get<StudentPlacementHistoryItem[]>(
    `/student-placements/students/${studentId}/history`,
    {
      params: { academicYearId },
    }
  );
  return response.data;
}

export interface EnrollStudentDto extends StudentPlacementContextDto {
  studentId: string;
  classId?: string;
}

export async function getAllStudentEnrollments(studentId: string): Promise<StudentEnrollmentDetails[]> {
  const response = await httpClient.get<StudentEnrollmentDetails[]>(
    `/student-placements/students/${studentId}/enrollments`
  );
  return response.data;
}

export async function enrollStudent(dto: EnrollStudentDto): Promise<StudentEnrollmentDetails> {
  const response = await httpClient.post<StudentEnrollmentDetails>('/student-placements/enroll', dto);
  return response.data;
}

export async function assignStudentPlacement(dto: AssignStudentPlacementDto) {
  const response = await httpClient.post('/student-placements/assign', dto);
  return response.data;
}

export async function moveStudentPlacement(dto: MoveStudentPlacementDto) {
  const response = await httpClient.post('/student-placements/move', dto);
  return response.data;
}

export async function removeStudentPlacement(dto: RemoveStudentPlacementDto) {
  const response = await httpClient.post('/student-placements/remove', dto);
  return response.data;
}

export async function bulkAssignStudentPlacement(dto: BulkAssignStudentPlacementDto) {
  const response = await httpClient.post('/student-placements/bulk-assign', dto);
  return response.data;
}
