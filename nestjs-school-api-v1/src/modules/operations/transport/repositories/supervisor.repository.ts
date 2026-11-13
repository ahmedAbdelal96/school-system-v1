import { Injectable } from '@nestjs/common';
import { Prisma, BusSupervisors } from '@prisma/client';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { PrismaTransaction } from './bus.repository';

export type SupervisorWithRelations = BusSupervisors & {
  users?: {
    id: string;
    fullName: string;
    nameAr: string | null;
    phone: string | null;
    avatar: string | null;
  } | null;
  buses?: {
    id: string;
    busNumber: string;
    capacity: number | null;
  } | null;
};

@Injectable()
export class SupervisorRepository {
  constructor(private readonly prisma: PrismaService) {}

  private baseWhere(schoolId: string): Prisma.BusSupervisorsWhereInput {
    return { schoolId, isDeleted: false };
  }

  private get defaultInclude(): Prisma.BusSupervisorsInclude {
    return {
      users: {
        select: { id: true, fullName: true, nameAr: true, phone: true, avatar: true },
      },
      buses: {
        select: { id: true, busNumber: true, capacity: true },
      },
    };
  }

  async create(
    data: Prisma.BusSupervisorsCreateInput,
    tx?: PrismaTransaction,
  ): Promise<BusSupervisors> {
    const client = tx || this.prisma;
    return client.busSupervisors.create({ data });
  }

  async findById(
    id: string,
    schoolId: string,
    tx?: PrismaTransaction,
  ): Promise<SupervisorWithRelations | null> {
    const client = tx || this.prisma;
    return client.busSupervisors.findFirst({
      where: { id, ...this.baseWhere(schoolId) },
      include: this.defaultInclude,
    }) as Promise<SupervisorWithRelations | null>;
  }

  async findByBusAndSupervisor(
    busId: string,
    supervisorId: string,
    tx?: PrismaTransaction,
  ): Promise<BusSupervisors | null> {
    const client = tx || this.prisma;
    return client.busSupervisors.findFirst({
      where: { busId, supervisorId },
    });
  }

  async findByBusId(
    busId: string,
    schoolId: string,
    activeOnly = true,
    tx?: PrismaTransaction,
  ): Promise<SupervisorWithRelations[]> {
    const client = tx || this.prisma;
    return client.busSupervisors.findMany({
      where: {
        busId,
        ...this.baseWhere(schoolId),
        ...(activeOnly ? { isActive: true } : {}),
      },
      include: this.defaultInclude,
      orderBy: { role: 'asc' },
    }) as Promise<SupervisorWithRelations[]>;
  }

  async findBySupervisorId(
    supervisorId: string,
    schoolId: string,
    tx?: PrismaTransaction,
  ): Promise<SupervisorWithRelations[]> {
    const client = tx || this.prisma;
    return client.busSupervisors.findMany({
      where: { supervisorId, ...this.baseWhere(schoolId), isActive: true },
      include: this.defaultInclude,
    }) as Promise<SupervisorWithRelations[]>;
  }

  async findMany(
    schoolId: string,
    params: {
      skip?: number;
      take?: number;
      where?: Prisma.BusSupervisorsWhereInput;
      orderBy?: Prisma.BusSupervisorsOrderByWithRelationInput;
    },
    tx?: PrismaTransaction,
  ): Promise<SupervisorWithRelations[]> {
    const client = tx || this.prisma;
    const { skip, take, where, orderBy } = params;

    return client.busSupervisors.findMany({
      where: { ...this.baseWhere(schoolId), ...where },
      skip,
      take,
      orderBy: orderBy || { createdAt: 'desc' },
      include: this.defaultInclude,
    }) as Promise<SupervisorWithRelations[]>;
  }

  async count(
    schoolId: string,
    where?: Prisma.BusSupervisorsWhereInput,
    tx?: PrismaTransaction,
  ): Promise<number> {
    const client = tx || this.prisma;
    return client.busSupervisors.count({
      where: { ...this.baseWhere(schoolId), ...where },
    });
  }

  async update(
    id: string,
    data: Prisma.BusSupervisorsUpdateInput,
    tx?: PrismaTransaction,
  ): Promise<BusSupervisors> {
    const client = tx || this.prisma;
    return client.busSupervisors.update({
      where: { id },
      data,
    });
  }

  async softDelete(id: string, deletedBy: string, tx?: PrismaTransaction): Promise<BusSupervisors> {
    const client = tx || this.prisma;
    return client.busSupervisors.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy,
        isActive: false,
      },
    });
  }

  async deactivate(id: string, tx?: PrismaTransaction): Promise<BusSupervisors> {
    const client = tx || this.prisma;
    return client.busSupervisors.update({
      where: { id },
      data: { isActive: false },
    });
  }

  async activate(id: string, tx?: PrismaTransaction): Promise<BusSupervisors> {
    const client = tx || this.prisma;
    return client.busSupervisors.update({
      where: { id },
      data: { isActive: true },
    });
  }
}
