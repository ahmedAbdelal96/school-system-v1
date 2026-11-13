import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { RouteRepository, RouteWithRelations } from '../repositories/route.repository';
import { StudentBusRepository } from '../repositories/student-bus.repository';
import { TransportValidationService } from './transport-validation.service';
import {
  CreateBusRouteDto,
  UpdateBusRouteDto,
  AssignBusToRouteDto,
  AssignStudentToRouteDto,
  BulkAssignStudentsDto,
  RemoveStudentFromRouteDto,
} from '../dto';
import { BusRouteEntity, StudentBusEntity } from '../entities';
import { CountersService } from '../../../platform/counters/counters.service';

@Injectable()
export class RouteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
    private readonly routeRepo: RouteRepository,
    private readonly studentBusRepo: StudentBusRepository,
    private readonly validation: TransportValidationService,
    private readonly countersService: CountersService,
  ) {}

  // ===== ROUTE CRUD =====

  async create(dto: CreateBusRouteDto, schoolId: string): Promise<BusRouteEntity> {
    this.logger.log(`Creating route: ${dto.name}`, 'RouteService.create');

    if (dto.busId) {
      await this.validation.validateBusBelongsToSchool(dto.busId, schoolId);
    }

    const route = await this.prisma.$transaction(async (tx) => {
      const createdRoute = await this.routeRepo.create(
        {
          schools: { connect: { id: schoolId } },
          name: dto.name,
          nameAr: dto.nameAr,
          description: dto.description,
          descriptionAr: dto.descriptionAr,
          startPoint: dto.startPoint,
          startPointAr: dto.startPointAr,
          endPoint: dto.endPoint,
          endPointAr: dto.endPointAr,
          estimatedTime: dto.estimatedTime,
          isActive: dto.isActive ?? true,
          ...(dto.busId && { buses: { connect: { id: dto.busId } } }),
        },
        tx,
      );
      await this.countersService.incrementCounters(
        schoolId,
        'transport-routes',
        {
          total: 1,
          [dto.isActive === false ? 'inactive' : 'active']: 1,
        },
        'list',
        tx as any,
      );
      return createdRoute;
    });

    this.logger.log(`Route created: ${route.id}`, 'RouteService.create');
    return this.mapRouteToEntity(route);
  }

  async update(routeId: string, dto: UpdateBusRouteDto, schoolId: string): Promise<BusRouteEntity> {
    this.logger.log(`Updating route: ${routeId}`, 'RouteService.update');

    await this.validation.validateRouteExists(routeId, schoolId);

    if (dto.busId) {
      await this.validation.validateBusBelongsToSchool(dto.busId, schoolId);
    }

    const route = await this.prisma.$transaction(async (tx) => {
      const currentRoute = await tx.busRoutes.findFirst({
        where: { id: routeId, schoolId, isDeleted: false },
        select: { isActive: true },
      });

      if (!currentRoute) {
        throw new NotFoundException('Route not found');
      }

      const updatedRoute = await this.routeRepo.update(
        routeId,
        {
          ...(dto.name && { name: dto.name }),
          ...(dto.nameAr !== undefined && { nameAr: dto.nameAr }),
          ...(dto.description !== undefined && { description: dto.description }),
          ...(dto.descriptionAr !== undefined && { descriptionAr: dto.descriptionAr }),
          ...(dto.startPoint !== undefined && { startPoint: dto.startPoint }),
          ...(dto.startPointAr !== undefined && { startPointAr: dto.startPointAr }),
          ...(dto.endPoint !== undefined && { endPoint: dto.endPoint }),
          ...(dto.endPointAr !== undefined && { endPointAr: dto.endPointAr }),
          ...(dto.estimatedTime !== undefined && { estimatedTime: dto.estimatedTime }),
          ...(dto.isActive !== undefined && { isActive: dto.isActive }),
          ...(dto.busId !== undefined && { busId: dto.busId || null }),
        },
        tx,
      );

      if (dto.isActive !== undefined && dto.isActive !== currentRoute.isActive) {
        await this.countersService.transitionStatus(
          schoolId,
          'transport-routes',
          currentRoute.isActive ? 'active' : 'inactive',
          dto.isActive ? 'active' : 'inactive',
          'list',
          tx as any,
        );
      }

      return updatedRoute;
    });

    return this.mapRouteToEntity(route);
  }

  async delete(routeId: string, schoolId: string, deletedBy: string): Promise<void> {
    this.logger.log(`Deleting route: ${routeId}`, 'RouteService.delete');

    await this.validation.validateRouteExists(routeId, schoolId);
    await this.validation.validateRouteCanBeDeleted(routeId);

    await this.prisma.$transaction(async (tx) => {
      const existingRoute = await tx.busRoutes.findFirst({
        where: { id: routeId, schoolId, isDeleted: false },
        select: { isActive: true },
      });

      if (!existingRoute) {
        throw new NotFoundException('Route not found');
      }

      await this.routeRepo.softDelete(routeId, deletedBy, tx);
      await this.countersService.incrementCounters(
        schoolId,
        'transport-routes',
        {
          deleted: 1,
          [existingRoute.isActive ? 'active' : 'inactive']: -1,
        },
        'list',
        tx as any,
      );
    });
  }

  async assignBus(
    routeId: string,
    dto: AssignBusToRouteDto,
    schoolId: string,
  ): Promise<BusRouteEntity> {
    this.logger.log(`Assigning bus to route: ${routeId}`, 'RouteService.assignBus');

    await this.validation.validateRouteExists(routeId, schoolId);
    await this.validation.validateBusBelongsToSchool(dto.busId, schoolId);

    const route = await this.prisma.$transaction(async (tx) => {
      return this.routeRepo.update(routeId, { buses: { connect: { id: dto.busId } } }, tx);
    });

    return this.mapRouteToEntity(route);
  }

  async removeBus(routeId: string, schoolId: string): Promise<BusRouteEntity> {
    this.logger.log(`Removing bus from route: ${routeId}`, 'RouteService.removeBus');

    await this.validation.validateRouteExists(routeId, schoolId);

    const route = await this.prisma.$transaction(async (tx) => {
      return this.routeRepo.update(routeId, { buses: { disconnect: true } }, tx);
    });

    return this.mapRouteToEntity(route);
  }

  // ===== STUDENT ASSIGNMENT =====

  async assignStudent(dto: AssignStudentToRouteDto, schoolId: string): Promise<StudentBusEntity> {
    this.logger.log(
      `Assigning student ${dto.studentId} to route ${dto.routeId}`,
      'RouteService.assignStudent',
    );

    await this.validation.validateStudentExists(dto.studentId, schoolId);
    await this.validation.validateRouteExists(dto.routeId, schoolId);
    await this.validation.validateStudentNotAssignedToRoute(dto.studentId, dto.routeId);

    const assignment = await this.prisma.$transaction(async (tx) => {
      return this.studentBusRepo.create(
        {
          schools: { connect: { id: schoolId } },
          students: { connect: { id: dto.studentId } },
          busRoutes: { connect: { id: dto.routeId } },
          pickupPoint: dto.pickupPoint,
          pickupPointAr: dto.pickupPointAr,
          pickupTime: dto.pickupTime,
          dropoffPoint: dto.dropoffPoint,
          dropoffPointAr: dto.dropoffPointAr,
          dropoffTime: dto.dropoffTime,
        },
        tx,
      );
    });

    // Fetch with relations
    const result = await this.studentBusRepo.findById(assignment.id, schoolId);
    return this.mapStudentBusToEntity(result!);
  }

  async bulkAssignStudents(
    dto: BulkAssignStudentsDto,
    schoolId: string,
  ): Promise<{ success: number; failed: number }> {
    this.logger.log(
      `Bulk assigning ${dto.assignments.length} students`,
      'RouteService.bulkAssignStudents',
    );

    let success = 0;
    let failed = 0;

    for (const assignment of dto.assignments) {
      try {
        await this.assignStudent(assignment, schoolId);
        success++;
      } catch {
        failed++;
      }
    }

    return { success, failed };
  }

  async removeStudent(
    dto: RemoveStudentFromRouteDto,
    schoolId: string,
    deletedBy: string,
  ): Promise<void> {
    this.logger.log(
      `Removing student ${dto.studentId} from route ${dto.routeId}`,
      'RouteService.removeStudent',
    );

    const assignmentId = await this.validation.validateStudentAssignmentExists(
      dto.studentId,
      dto.routeId,
      schoolId,
    );

    await this.prisma.$transaction(async (tx) => {
      await this.studentBusRepo.softDelete(assignmentId, deletedBy, tx);
    });
  }

  async getRouteStudents(routeId: string, schoolId: string): Promise<StudentBusEntity[]> {
    await this.validation.validateRouteExists(routeId, schoolId);
    const assignments = await this.studentBusRepo.findByRouteId(routeId, schoolId);
    return assignments.map((a) => this.mapStudentBusToEntity(a));
  }

  async getStudentRoutes(studentId: string, schoolId: string): Promise<BusRouteEntity[]> {
    await this.validation.validateStudentExists(studentId, schoolId);
    const assignments = await this.studentBusRepo.findByStudentId(studentId, schoolId);
    return assignments.filter((a) => a.busRoutes).map((a) => this.mapRouteToEntity(a.busRoutes!));
  }

  // ===== MAPPERS =====

  private mapRouteToEntity(route: RouteWithRelations | any): BusRouteEntity {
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
      studentCount: route._count?.studentBusRoutes || route.studentBusRoutes?.length || 0,
    };
  }

  private mapStudentBusToEntity(assignment: any): StudentBusEntity {
    return {
      id: assignment.id,
      studentId: assignment.studentId,
      busRouteId: assignment.busRouteId,
      pickupPoint: assignment.pickupPoint,
      pickupPointAr: assignment.pickupPointAr,
      pickupTime: assignment.pickupTime,
      dropoffPoint: assignment.dropoffPoint,
      dropoffPointAr: assignment.dropoffPointAr,
      dropoffTime: assignment.dropoffTime,
      createdAt: assignment.createdAt,
      updatedAt: assignment.updatedAt,
      student: assignment.students
        ? {
            id: assignment.students.id,
            fullName: assignment.students.users?.fullName,
            nameAr: assignment.students.users?.nameAr,
            avatar: assignment.students.users?.avatar,
            gradeLevel: assignment.students.gradeLevels
              ? {
                  name: assignment.students.gradeLevels.name,
                  nameAr: assignment.students.gradeLevels.nameAr,
                }
              : undefined,
            class: assignment.students.classes
              ? {
                  name: assignment.students.classes.name,
                  nameAr: assignment.students.classes.nameAr,
                }
              : undefined,
          }
        : undefined,
      busRoute: assignment.busRoutes
        ? {
            id: assignment.busRoutes.id,
            name: assignment.busRoutes.name,
            nameAr: assignment.busRoutes.nameAr,
            busNumber: assignment.busRoutes.buses?.busNumber,
          }
        : undefined,
    };
  }
}
