import httpClient from './http-client';
import type {
  BusEntity,
  CreateBusDto,
  QueryBusesDto,
  QueryRoutesDto,
  PaginatedTransportResponse,
  UpdateBusDto,
  RouteEntity,
  CreateRouteDto,
  UpdateRouteDto,
  TripEntity,
  TripLogEntity,
  Location,
} from '@/types/transport';

const BUS_BASE_URL = '/transport/buses';
const ROUTE_BASE_URL = '/transport/routes';
const TRIP_BASE_URL = '/transport/trips';
const MAX_QUERY_LIMIT = 100;

function clampQueryLimit<T extends { limit?: number }>(params?: T): T | undefined {
  if (!params || typeof params.limit !== 'number') return params;
  if (params.limit <= MAX_QUERY_LIMIT) return params;
  return { ...params, limit: MAX_QUERY_LIMIT };
}

function normalizeBusPayload(data: CreateBusDto | UpdateBusDto) {
  return {
    busNumber: data.busNumber,
    busDriverId: data.busDriverId,
    capacity: data.capacity,
    status: data.status,
    plateNumber: data.plateNumber,
    model: data.model,
    year: data.year,
  };
}

function normalizeRoutePayload(data: CreateRouteDto | UpdateRouteDto) {
  return {
    name: data.name,
    nameAr: data.nameAr,
    busId: data.busId,
    description: data.description,
    descriptionAr: data.descriptionAr,
    startPoint: data.startPoint,
    startPointAr: data.startPointAr,
    endPoint: data.endPoint,
    endPointAr: data.endPointAr,
    estimatedTime: data.estimatedTime,
    isActive: data.isActive,
  };
}

export const transportApi = {
  // ============================================================================
  // Bus Operations
  // ============================================================================
  getAllBuses: (params?: QueryBusesDto) =>
    httpClient.get<PaginatedTransportResponse<BusEntity>>(BUS_BASE_URL, {
      params: clampQueryLimit(params),
    }),
  
  getBusById: (id: string) => httpClient.get<BusEntity>(`${BUS_BASE_URL}/${id}`),
  
  createBus: (data: CreateBusDto) =>
    httpClient.post<BusEntity>(BUS_BASE_URL, normalizeBusPayload(data)),
  
  updateBus: (id: string, data: UpdateBusDto) => 
    httpClient.put<BusEntity>(`${BUS_BASE_URL}/${id}`, normalizeBusPayload(data)),
    
  deleteBus: (id: string) => httpClient.delete<{message: string}>(`${BUS_BASE_URL}/${id}`),

  // ============================================================================
  // Route Operations
  // ============================================================================
  getAllRoutes: (params?: QueryRoutesDto) =>
    httpClient.get<PaginatedTransportResponse<RouteEntity>>(ROUTE_BASE_URL, {
      params: clampQueryLimit(params),
    }),
  
  getRouteById: (id: string) => httpClient.get<RouteEntity>(`${ROUTE_BASE_URL}/${id}`),
  
  createRoute: (data: CreateRouteDto) =>
    httpClient.post<RouteEntity>(ROUTE_BASE_URL, normalizeRoutePayload(data)),
  
  updateRoute: (id: string, data: UpdateRouteDto) => 
    httpClient.put<RouteEntity>(`${ROUTE_BASE_URL}/${id}`, normalizeRoutePayload(data)),
    
  deleteRoute: (id: string) => httpClient.delete<{message: string}>(`${ROUTE_BASE_URL}/${id}`),

  // ============================================================================
  // Trip & Tracking Operations
  // ============================================================================
  getActiveTrips: () => httpClient.get<TripEntity[]>(`${TRIP_BASE_URL}/active`),
  
  getTripById: (id: string) => httpClient.get<TripEntity>(`${TRIP_BASE_URL}/${id}`),
  
  // Driver Actions
  startTrip: (routeId: string, busId: string) => 
    httpClient.post<TripEntity>(`${TRIP_BASE_URL}/start`, { routeId, busId }),
    
  endTrip: (tripId: string) => 
    httpClient.post<TripEntity>(`${TRIP_BASE_URL}/${tripId}/end`),
    
  // Tracking
  updateLocation: (tripId: string, location: Location) =>
    httpClient.post(`${TRIP_BASE_URL}/${tripId}/location`, location),
    
  // Boarding Logs
  logStudentAction: (tripId: string, data: Partial<TripLogEntity>) =>
    httpClient.post<TripLogEntity>(`${TRIP_BASE_URL}/${tripId}/log`, data),
    
  // Sync (Offline Mode)
  syncLogs: (logs: TripLogEntity[]) =>
    httpClient.post<{ synced: number }>(`${TRIP_BASE_URL}/sync`, { logs }),
};
