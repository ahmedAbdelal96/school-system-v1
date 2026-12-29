import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { BusRepository, BusWithRelations } from '../repositories/bus.repository';
import { SupervisorRepository } from '../repositories/supervisor.repository';
import { TransportValidationService } from './transport-validation.service';
import { CreateBusDto, UpdateBusDto, AssignDriverDto } from '../dto';
import { BusEntity } from '../entities';
import { CountersService } from '../../../platform/counters/counters.service';

@Injectable()
export class BusService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
    private readonly busRepo: BusRepository,
    private readonly supervisorRepo: SupervisorRepository,
    private readonly validation: TransportValidationService,
    private readonly countersService: CountersService,
  ) {}

  async create(dto: CreateBusDto, schoolId: string): Promise<BusEntity> {
    this.logger.log(`Creating bus: ${dto.busNumber}`, 'BusService.create');

    await this.validation.validateBusNumberUnique(dto.busNumber, schoolId);

    if (dto.busDriverId) {
      await this.validation.validateDriverExists(dto.busDriverId, schoolId);
    }

    const bus = await this.prisma.$transaction(async (tx) => {
      const createdBus = await this.busRepo.create(
        {
          schools: { connect: { id: schoolId } },
          busNumber: dto.busNumber,
          capacity: dto.capacity,
          status: dto.status || 'Active',
          plateNumber: dto.plateNumber,
          model: dto.model,
          year: dto.year,
          ...(dto.busDriverId && { users: { connect: { id: dto.busDriverId } } }),
        },
        tx,
      );
      await this.countersService.incrementCounters(
        schoolId,
        'transport-buses',
        {
          total: 1,
          [String(createdBus.status).toLowerCase()]: 1,
        },
        'list',
        tx as any,
      );
      return createdBus;
    });

    this.logger.log(`Bus created: ${bus.id}`, 'BusService.create');
    return this.mapToEntity(bus);
  }

  async update(busId: string, dto: UpdateBusDto, schoolId: string): Promise<BusEntity> {
    this.logger.log(`Updating bus: ${busId}`, 'BusService.update');

    await this.validation.validateBusExists(busId, schoolId);

    if (dto.busNumber) {
      await this.validation.validateBusNumberUnique(dto.busNumber, schoolId, busId);
    }

    if (dto.busDriverId) {
      await this.validation.validateDriverExists(dto.busDriverId, schoolId);
    }

    const bus = await this.prisma.$transaction(async (tx) => {
      if (dto.busDriverId !== undefined) await this.assertNoActiveTrip(tx, busId, schoolId);
      const currentBus = await tx.buses.findFirst({
        where: { id: busId, schoolId, isDeleted: false },
        select: { status: true },
      });

      if (!currentBus) {
        throw new NotFoundException('Bus not found');
      }

      const updatedBus = await this.busRepo.update(
        busId,
        schoolId,
        {
          ...(dto.busNumber && { busNumber: dto.busNumber }),
          ...(dto.capacity !== undefined && { capacity: dto.capacity }),
          ...(dto.status && { status: dto.status }),
          ...(dto.plateNumber !== undefined && { plateNumber: dto.plateNumber }),
          ...(dto.model !== undefined && { model: dto.model }),
          ...(dto.year !== undefined && { year: dto.year }),
          ...(dto.busDriverId !== undefined && {
            busDriverId: dto.busDriverId || null,
          }),
        },
        tx,
      );

      if (
        dto.status &&
        String(dto.status).toLowerCase() !== String(currentBus.status).toLowerCase()
      ) {
        await this.countersService.transitionStatus(
          schoolId,
          'transport-buses',
          String(currentBus.status),
          String(dto.status),
          'list',
          tx as any,
        );
      }

      return updatedBus;
    });

    this.logger.log(`Bus updated: ${busId}`, 'BusService.update');
    return this.mapToEntity(bus);
  }

  async delete(busId: string, schoolId: string, deletedBy: string): Promise<void> {
    this.logger.log(`Deleting bus: ${busId}`, 'BusService.delete');

    await this.validation.validateBusExists(busId, schoolId);
    await this.validation.validateBusCanBeDeleted(busId, schoolId);

    await this.prisma.$transaction(async (tx) => {
      await this.assertNoActiveTrip(tx, busId, schoolId);
      const existingBus = await tx.buses.findFirst({
        where: { id: busId, schoolId, isDeleted: false },
        select: { status: true },
      });

      if (!existingBus) {
        throw new NotFoundException('Bus not found');
      }

      await this.busRepo.softDelete(busId, deletedBy, tx);
      await this.countersService.incrementCounters(
        schoolId,
        'transport-buses',
        {
          deleted: 1,
          [String(existingBus.status).toLowerCase()]: -1,
        },
        'list',
        tx as any,
      );
    });

    this.logger.log(`Bus deleted: ${busId}`, 'BusService.delete');
  }

  async restore(busId: string, schoolId: string): Promise<BusEntity> {
    this.logger.log(`Restoring bus: ${busId}`, 'BusService.restore');

    const bus = await this.prisma.$transaction(async (tx) => {
      const existingBus = await tx.buses.findFirst({
        where: { id: busId, schoolId },
        select: { status: true, isDeleted: true },
      });

      if (!existingBus) {
        throw new NotFoundException('Bus not found');
      }

      const restoredBus = await this.busRepo.restore(busId, tx);

      if (existingBus.isDeleted) {
        await this.countersService.incrementCounters(
          schoolId,
          'transport-buses',
          {
            deleted: -1,
            [String(existingBus.status).toLowerCase()]: 1,
          },
          'list',
          tx as any,
        );
      }

      return restoredBus;
    });

    return this.mapToEntity(bus);
  }

  async assignDriver(busId: string, dto: AssignDriverDto, schoolId: string): Promise<BusEntity> {
    this.logger.log(`Assigning driver to bus: ${busId}`, 'BusService.assignDriver');

    await this.validation.validateBusExists(busId, schoolId);
    await this.validation.validateDriverExists(dto.driverId, schoolId);

    const bus = await this.prisma.$transaction(async (tx) => {
      await this.assertNoActiveTrip(tx, busId, schoolId);
      return this.busRepo.update(busId, schoolId, { users: { connect: { id: dto.driverId } } }, tx);
    });

    return this.mapToEntity(bus);
  }

  async removeDriver(busId: string, schoolId: string): Promise<BusEntity> {
    this.logger.log(`Removing driver from bus: ${busId}`, 'BusService.removeDriver');

    await this.validation.validateBusExists(busId, schoolId);

    const bus = await this.prisma.$transaction(async (tx) => {
      await this.assertNoActiveTrip(tx, busId, schoolId);
      return this.busRepo.update(busId, schoolId, { users: { disconnect: true } }, tx);
    });

    return this.mapToEntity(bus);
  }

  // ===== SUPERVISOR MANAGEMENT =====

  private async assertNoActiveTrip(tx: Prisma.TransactionClient, busId: string, schoolId: string): Promise<void> {
    const buses = await tx.$queryRaw<Array<{ id: string }>>`SELECT "_id" AS id FROM "buses" WHERE "_id" = ${busId}::uuid AND "schoolId" = ${schoolId}::uuid AND "isDeleted" = false FOR UPDATE`;
    if (!buses.length) throw new NotFoundException('Bus not found');
    const trips = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "driver_trips" WHERE "busId" = ${busId}::uuid AND "schoolId" = ${schoolId}::uuid AND "endedAt" IS NULL LIMIT 1`;
    if (trips.length) throw new ConflictException('End the active trip before changing the bus driver or removing the bus');
  }

  async addSupervisor(
    busId: string,
    supervisorId: string,
    schoolId: string,
    data: { role?: string; phone?: string; emergencyPhone?: string },
  ): Promise<void> {
    this.logger.log(`Adding supervisor to bus: ${busId}`, 'BusService.addSupervisor');

    await this.validation.validateBusExists(busId, schoolId);
    await this.validation.validateSupervisorUserExists(supervisorId);
    await this.validation.validateSupervisorNotAssigned(busId, supervisorId);

    await this.prisma.$transaction(async (tx) => {
      await this.supervisorRepo.create(
        {
          schools: { connect: { id: schoolId } },
          buses: { connect: { id: busId } },
          users: { connect: { id: supervisorId } },
          role: data.role || 'Supervisor',
          phone: data.phone,
          emergencyPhone: data.emergencyPhone,
          isActive: true,
        },
        tx,
      );
    });
  }

  async removeSupervisor(
    supervisorAssignmentId: string,
    schoolId: string,
    deletedBy: string,
  ): Promise<void> {
    this.logger.log(
      `Removing supervisor: ${supervisorAssignmentId}`,
      'BusService.removeSupervisor',
    );

    await this.validation.validateSupervisorExists(supervisorAssignmentId, schoolId);

    await this.prisma.$transaction(async (tx) => {
      await this.supervisorRepo.softDelete(supervisorAssignmentId, deletedBy, tx);
    });
  }

  async getBusSupervisors(busId: string, schoolId: string) {
    await this.validation.validateBusExists(busId, schoolId);
    return this.supervisorRepo.findByBusId(busId, schoolId);
  }

  private mapToEntity(bus: BusWithRelations | any): BusEntity {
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
      routesCount: bus.busRoutes?.length || bus._count?.busRoutes || 0,
      supervisorsCount: bus.busSupervisors?.length || bus._count?.busSupervisors || 0,
    };
  }
}
