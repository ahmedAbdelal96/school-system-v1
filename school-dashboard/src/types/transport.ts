export type TransportStatus = 'Active' | 'Inactive' | 'Maintenance';
export type TripStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'DELAYED';
export type StudentBoardingStatus = 'PENDING' | 'BOARDED' | 'EXITED' | 'ABSENT' | 'NO_SHOW';

export interface Location {
  lat: number;
  lng: number;
  address?: string;
}

export interface BusEntity {
  id: string;
  schoolId: string;
  busNumber: string;
  busDriverId?: string;
  capacity?: number;
  status?: TransportStatus;
  plateNumber?: string;
  model?: string;
  year?: number;
  routesCount?: number;
  supervisorsCount?: number;
  totalStudents?: number;
  driver?: {
    id: string;
    fullName: string;
    nameAr?: string;
    phone?: string;
    avatar?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface RouteStop {
  id: string;
  name: string;
  location: Location;
  order: number;
  expectedTimeOffset: number; // Minutes from start
  studentIds: string[]; // Students assigned to this stop
}

export interface RouteEntity {
  id: string;
  schoolId: string;
  name: string;
  nameAr?: string;
  busId?: string;
  description?: string;
  descriptionAr?: string;
  startPoint?: string;
  startPointAr?: string;
  endPoint?: string;
  endPointAr?: string;
  estimatedTime?: number; // Minutes
  isActive?: boolean;
  studentCount?: number;
  bus?: BusEntity;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedTransportResponse<T> {
  data: T[];
  page: number;
  limit: number;
  totalPages: number;
  totalItems: number;
}

export interface QueryBusesDto {
  page?: number;
  limit?: number;
  search?: string;
  busNumber?: string;
  driverId?: string;
  status?: TransportStatus;
  assigned?: boolean;
  includeDriver?: boolean;
  includeRoutes?: boolean;
  includeSupervisors?: boolean;
  sortBy?: 'busNumber' | 'status' | 'capacity' | 'createdAt' | 'updatedAt';
  sortOrder?: 'asc' | 'desc';
}

export interface QueryRoutesDto {
  page?: number;
  limit?: number;
  search?: string;
  busId?: string;
  assigned?: boolean;
  isActive?: boolean;
  includeBus?: boolean;
  includeStudents?: boolean;
  includeStudentCount?: boolean;
  sortBy?: 'name' | 'estimatedTime' | 'isActive' | 'createdAt' | 'updatedAt';
  sortOrder?: 'asc' | 'desc';
}

export interface TripEntity {
  id: string;
  routeId: string;
  busId: string;
  driverId: string;
  date: string; // ISO Date YYYY-MM-DD
  startTime?: string;
  endTime?: string;
  status: TripStatus;
  currentLocation?: Location;
  completedStops: string[]; // IDs of stops passed
}

export interface TripLogEntity {
  id: string;
  tripId: string;
  studentId: string;
  stopId: string;
  action: StudentBoardingStatus;
  timestamp: string;
  location: Location;
  synced: boolean; // For offline mode handling
}

// DTOs
export interface CreateBusDto {
  busNumber: string;
  busDriverId?: string;
  capacity?: number;
  status?: TransportStatus;
  plateNumber?: string;
  model?: string;
  year?: number;
}

export type UpdateBusDto = Partial<CreateBusDto>;

export interface CreateRouteDto {
  name: string;
  nameAr?: string;
  busId?: string;
  description?: string;
  descriptionAr?: string;
  startPoint?: string;
  startPointAr?: string;
  endPoint?: string;
  endPointAr?: string;
  estimatedTime?: number;
  isActive?: boolean;
}

export type UpdateRouteDto = Partial<CreateRouteDto>;
