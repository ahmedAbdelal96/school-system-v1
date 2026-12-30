import { Injectable, Inject, Optional } from '@nestjs/common';
import { TenantContextService } from '../../../../common/tenant/tenant-context.service';
import { resolveCacheSchoolScope } from '../../../../cache/tenant-cache-scope';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { BusRepository, BusIncludeOptions } from '../repositories/bus.repository';
import { RouteRepository, RouteIncludeOptions } from '../repositories/route.repository';
import { QueryBusesDto, QueryBusRoutesDto } from '../dto';
import {
  BusEntity,
  BusRouteEntity,
  PaginatedBusesResponse,
  PaginatedRoutesResponse,
} from '../entities';

@Injectable()
export class TransportQueryService {
  private readonly CACHE_TTL = 60; // 60 seconds
  private static readonly MIN_PAGE = 1;
  private static readonly MIN_LIMIT = 1;
  private static readonly MAX_LIMIT = 100;

  constructor(
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
    private readonly busRepo: BusRepository,
    private readonly routeRepo: RouteRepository,
    @Optional() private readonly tenantContext?: TenantContextService,
  ) {}
  /** School scope for cache keys: explicit school, else request tenant, else 'unscoped'. */
  private cacheScope(explicitSchoolId?: string | null): string {
    return resolveCacheSchoolScope(explicitSchoolId, this.tenantContext);
  }


  // ===== BUS QUERIES =====

  async findBuses(query: QueryBusesDto, schoolId: string): Promise<PaginatedBusesResponse> {
    const {
      page = 1,
      limit = 10,
      search,
      busNumber,
      driverId,
      status,
      assigned,
      includeDriver,
      includeRoutes,
      includeSupervisors,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    const safePage = this.normalizePage(page);
    const safeLimit = this.normalizeLimit(limit, 10);
    const skip = (safePage - 1) * safeLimit;
    const where: any = {};

    if (search) {
      where.OR = [
        { busNumber: { contains: search, mode: 'insensitive' } },
        { plateNumber: { contains: search, mode: 'insensitive' } },
        { model: { contains: search, mode: 'insensitive' } },
        {
          users: {
            fullName: { contains: search, mode: 'insensitive' },
          },
        },
        {
          users: {
            nameAr: { contains: search, mode: 'insensitive' },
          },
        },
        {
          users: {
            phone: { contains: search, mode: 'insensitive' },
          },
        },
      ];
    }
    if (busNumber) {
      where.busNumber = { contains: busNumber, mode: 'insensitive' };
    }
    if (driverId) {
      where.busDriverId = driverId;
    }
    if (status) {
      where.status = status;
    }
    if (assigned !== undefined) {
      where.busDriverId = assigned ? { not: null } : null;
    }

    const includeOptions: BusIncludeOptions = {
      driver: includeDriver ?? true,
      routes: includeRoutes,
      supervisors: includeSupervisors,
      counts: true,
    };
    const busSortFieldMap: Record<string, string> = {
      busNumber: 'busNumber',
      status: 'status',
      capacity: 'capacity',
      createdAt: 'createdAt',
      updatedAt: 'updatedAt',
    };
    const resolvedBusSortField = busSortFieldMap[sortBy] ?? 'createdAt';
    const orderBy = { [resolvedBusSortField]: sortOrder };

    const [buses, totalItems] = await Promise.all([
      this.busRepo.findMany(schoolId, { skip, take: safeLimit, where, orderBy }, includeOptions),
      this.busRepo.count(schoolId, where),
    ]);

    const totalPages = Math.ceil(totalItems / safeLimit);

    return {
      data: buses.map((bus) => this.mapBusToEntity(bus)),
      page: safePage,
      limit: safeLimit,
      totalPages,
      totalItems,
    };
  }

  async findBusById(
    busId: string,
    schoolId: string,
    includeDetails = false,
  ): Promise<BusEntity | null> {
    const cacheKey = `bus:${schoolId}:${busId}:${includeDetails}`;
    const cached = await this.cacheManager.get<BusEntity>(cacheKey);
    if (cached) return cached;

    const includeOptions: BusIncludeOptions = includeDetails
      ? { driver: true, routes: true, supervisors: true, counts: true }
      : { driver: true };

    const bus = await this.busRepo.findById(busId, schoolId, includeOptions);
    if (!bus) return null;

    const entity = this.mapBusToEntity(bus);
    await this.cacheManager.set(cacheKey, entity, this.CACHE_TTL);
    return entity;
  }

  async getBusStatistics(schoolId: string) {
    const cacheKey = `bus:stats:${schoolId}`;
    const cached = await this.cacheManager.get(cacheKey);
    if (cached) return cached;

    const stats = await this.busRepo.getStatistics(schoolId);
    await this.cacheManager.set(cacheKey, stats, this.CACHE_TTL);
    return stats;
  }

  // ===== ROUTE QUERIES =====

  async findRoutes(query: QueryBusRoutesDto, schoolId: string): Promise<PaginatedRoutesResponse> {
    const {
      page = 1,
      limit = 10,
      search,
      busId,
      assigned,
      isActive,
      includeBus,
      includeStudents,
      includeStudentCount,
      sortBy = 'name',
      sortOrder = 'asc',
    } = query;

    const safePage = this.normalizePage(page);
    const safeLimit = this.normalizeLimit(limit, 10);
    const skip = (safePage - 1) * safeLimit;
    const where: any = {};

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { nameAr: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (busId) {
      where.busId = busId;
    }
    if (assigned !== undefined) {
      where.busId = assigned ? { not: null } : null;
    }
    if (isActive !== undefined) {
      where.isActive = isActive;
    }

    const includeOptions: RouteIncludeOptions = {
      bus: includeBus ?? true,
      students: includeStudents,
      studentCount: includeStudentCount ?? true,
    };
    const routeSortFieldMap: Record<string, string> = {
      name: 'name',
      estimatedTime: 'estimatedTime',
      isActive: 'isActive',
      createdAt: 'createdAt',
      updatedAt: 'updatedAt',
    };
    const resolvedRouteSortField = routeSortFieldMap[sortBy] ?? 'name';
    const orderBy = { [resolvedRouteSortField]: sortOrder };

    const [routes, totalItems] = await Promise.all([
      this.routeRepo.findMany(schoolId, { skip, take: safeLimit, where, orderBy }, includeOptions),
      this.routeRepo.count(schoolId, where),
    ]);

    const totalPages = Math.ceil(totalItems / safeLimit);

    return {
      data: routes.map((route) => this.mapRouteToEntity(route)),
      page: safePage,
      limit: safeLimit,
      totalPages,
      totalItems,
    };
  }

  async findRouteById(
    routeId: string,
    schoolId: string,
    includeDetails = false,
  ): Promise<BusRouteEntity | null> {
    const includeOptions: RouteIncludeOptions = includeDetails
      ? { bus: true, students: true, studentCount: true }
      : { bus: true, studentCount: true };

    const route = await this.routeRepo.findById(routeId, schoolId, includeOptions);
    if (!route) return null;

    return this.mapRouteToEntity(route);
  }

  // ===== CACHE INVALIDATION =====

  async invalidateBusCache(busId: string, schoolId?: string): Promise<void> {
    const scope = this.cacheScope(schoolId);
    await this.cacheManager.del(`bus:${scope}:${busId}:true`);
    await this.cacheManager.del(`bus:${scope}:${busId}:false`);
  }

  async invalidateStatsCache(schoolId: string): Promise<void> {
    await this.cacheManager.del(`bus:stats:${schoolId}`);
  }

  // ===== MAPPERS =====

  private mapBusToEntity(bus: any): BusEntity {
    return {
      id: bus.id,
      schoolId: bus.schoolId,
      busNumber: bus.busNumber,
      busDriverId: bus.busDriverId,
      capacity: bus.capacity,
      status: bus.status,
      plateNumber: bus.plateNumber,
      model: bus.model,
      year: bus.year,
      createdAt: bus.createdAt,
      updatedAt: bus.updatedAt,
      driver: bus.users
        ? {
            id: bus.users.id,
            fullName: bus.users.fullName,
            nameAr: bus.users.nameAr,
            phone: bus.users.phone,
            avatar: bus.users.avatar,
          }
        : undefined,
      routes: bus.busRoutes?.map((r: any) => ({
        id: r.id,
        name: r.name,
        nameAr: r.nameAr,
        studentCount: r._count?.studentBusRoutes || 0,
      })),
      supervisors: bus.busSupervisors?.map((s: any) => ({
        id: s.id,
        role: s.role,
        phone: s.phone,
        user: s.users
          ? {
              id: s.users.id,
              fullName: s.users.fullName,
              nameAr: s.users.nameAr,
              phone: s.users.phone,
            }
          : undefined,
      })),
      routesCount: bus._count?.busRoutes || bus.busRoutes?.length || 0,
      supervisorsCount: bus._count?.busSupervisors || bus.busSupervisors?.length || 0,
      totalStudents:
        bus.busRoutes?.reduce(
          (total: number, route: any) => total + (route._count?.studentBusRoutes || 0),
          0,
        ) || 0,
    };
  }

  private mapRouteToEntity(route: any): BusRouteEntity {
    return {
      id: route.id,
      schoolId: route.schoolId,
      name: route.name,
      nameAr: route.nameAr,
      busId: route.busId,
      description: route.description,
      descriptionAr: route.descriptionAr,
      startPoint: route.startPoint,
      startPointAr: route.startPointAr,
      endPoint: route.endPoint,
      endPointAr: route.endPointAr,
      estimatedTime: route.estimatedTime,
      isActive: route.isActive,
      createdAt: route.createdAt,
      updatedAt: route.updatedAt,
      bus: route.buses
        ? {
            id: route.buses.id,
            busNumber: route.buses.busNumber,
            capacity: route.buses.capacity,
          }
        : undefined,
      students: route.studentBusRoutes?.map((sbr: any) => ({
        id: sbr.id,
        studentId: sbr.studentId,
        student: sbr.students
          ? {
              id: sbr.students.id,
              studentCode: sbr.students.studentCode,
              fullName: sbr.students.users?.fullName,
              nameAr: sbr.students.users?.nameAr,
              avatar: sbr.students.users?.avatar,
            }
          : undefined,
      })),
      studentCount: route._count?.studentBusRoutes || route.studentBusRoutes?.length || 0,
    };
  }

  private normalizePage(page?: number): number {
    if (!Number.isFinite(page as number)) {
      return TransportQueryService.MIN_PAGE;
    }
    return Math.max(Math.floor(page as number), TransportQueryService.MIN_PAGE);
  }

  private normalizeLimit(limit: number | undefined, fallback: number): number {
    if (!Number.isFinite(limit as number)) {
      return fallback;
    }
    const normalized = Math.floor(limit as number);
    return Math.min(
      Math.max(normalized, TransportQueryService.MIN_LIMIT),
      TransportQueryService.MAX_LIMIT,
    );
  }
}
