/**
 * Attendance Module Types
 * Based on backend DTOs from nestjs-school-api-v1/src/modules/attendance/dto/
 * And Entities from nestjs-school-api-v1/src/modules/attendance/entities/
 */

export enum AttendanceStatus {
  Present = 'Present',
  Absent = 'Absent',
  Late = 'Late',
}

export enum AttendanceEventType {
  CheckIn = 'CheckIn',
  CheckOut = 'CheckOut',
}

export enum AttendanceLocationType {
  Bus = 'Bus',
  SchoolGate = 'SchoolGate',
  Building = 'Building',
  Class = 'Class',
  Cafeteria = 'Cafeteria',
  Library = 'Library',
  Playground = 'Playground',
  Other = 'Other',
}

export enum RecordingMethod {
  NFC = 'NFC',
  QR = 'QR',
  Manual = 'Manual',
  Biometric = 'Biometric',
}

// DTO Interfaces

export interface CheckInDto {
  studentId: string;
  schoolId: string;
  locationType?: AttendanceLocationType;
  locationId?: string;
  timetableId?: string;
  locationName?: string;
  method?: RecordingMethod;
  deviceId?: string;
  status?: AttendanceStatus | 'Excused';
  timestamp?: string;
}

export interface BulkCheckInDto {
  records: CheckInDto[];
}

export interface CheckOutDto {
  sessionId: string;
  studentId: string;
  schoolId: string;
  method?: RecordingMethod;
  deviceId?: string;
  timestamp?: string;
}

export interface CreateAttendanceDto {
  studentId: string;
  deviceId?: string;
  status: AttendanceStatus;
  timestamp?: string;
}

export interface UpdateAttendanceDto {
  timestamp?: string;
  status?: AttendanceStatus;
  locationType?: AttendanceLocationType;
  locationId?: string;
  locationName?: string;
  method?: RecordingMethod;
  deviceId?: string;
}

export interface AttendanceQueryDto {
  studentId?: string;
  locationType?: AttendanceLocationType;
  locationId?: string;
  eventType?: AttendanceEventType;
  status?: AttendanceStatus;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  includeDeleted?: boolean;
}

// Entity / Response Interfaces

export interface AttendanceEntity {
  id: string;
  schoolId?: string;
  studentId?: string;
  sessionId?: string;
  deviceId?: string;
  timestamp: string;
  status: AttendanceStatus;
  eventType?: AttendanceEventType;
  locationType?: AttendanceLocationType;
  locationId?: string;
  timetableId?: string;
  academicYearId?: string | null;
  gradeLevelId?: string | null;
  classId?: string | null;
  locationName?: string;
  method?: RecordingMethod;
  isDeleted?: boolean;
  deletedAt?: string;
  createdAt?: string;
  updatedAt?: string;
  // Joined fields
  studentName?: string | null;
  studentNameAr?: string | null;
  studentCode?: string | null;
  studentClass?: string;
  deviceLocation?: string;
  // Relations
  student?: {
    id: string;
    user?: {
      fullName: string;
      nameAr?: string | null;
      avatar?: string | null;
    };
    class?: {
      id: string;
      name: string;
    };
    gradeLevel?: {
      id: string;
      name: string;
    };
  };
}

export interface AttendanceListResponse {
  data: AttendanceEntity[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AttendanceStatsEntity {
  totalRecords: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  attendanceRate: number;
  todaysSummary: {
    present: number;
    absent: number;
    late: number;
    total: number;
  };
}

export interface CheckInResponse {
  success: boolean;
  data: AttendanceEntity;
}
