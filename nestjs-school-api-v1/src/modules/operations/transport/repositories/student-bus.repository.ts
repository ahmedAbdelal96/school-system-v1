import { Injectable } from '@nestjs/common';
import { Prisma, StudentBusRoutes } from '@prisma/client';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { PrismaTransaction } from './bus.repository';

export type StudentBusWithRelations = StudentBusRoutes & {
  students?: {
    id: string;
    users?: {
      id: string;
      fullName: string;
      nameAr: string | null;
      avatar: string | null;
      phone: string | null;
    } | null;
    gradeLevels?: { id: string; name: string; nameAr: string | null } | null;
    classes?: { id: string; name: string; nameAr: string | null } | null;
  } | null;
  busRoutes?: {
    id: string;
    name: string;
    nameAr: string | null;
    description: string | null;
    buses?: { id: string; busNumber: string } | null;
  } | null;
};

@Injectable()
export class StudentBusRepository {
  constructor(private readonly prisma: PrismaService) {}

  private baseWhere(schoolId: string): Prisma.StudentBusRoutesWhereInput {
    return { schoolId, isDeleted: false };
  }

  private get defaultInclude(): Prisma.StudentBusRoutesInclude {
    return {
      students: {
        include: {
          users: { select: { id: true, fullName: true, nameAr: true, avatar: true, phone: true } },
          gradeLevels: { select: { id: true, name: true, nameAr: true } },
          classes: { select: { id: true, name: true, nameAr: true } },
        },
      },
      busRoutes: {
        select: {
          id: true,
          name: true,
          nameAr: true,
          description: true,
          buses: { select: { id: true, busNumber: true } },
        },
      },
    };
  }

  async create(
    data: Prisma.StudentBusRoutesCreateInput,
    tx?: PrismaTransaction,
  ): Promise<StudentBusRoutes> {
    const client = tx || this.prisma;
    return client.studentBusRoutes.create({ data });
  }

  async findById(
    id: string,
    schoolId: string,
    tx?: PrismaTransaction,
  ): Promise<StudentBusWithRelations | null> {
    const client = tx || this.prisma;
    return client.studentBusRoutes.findFirst({
      where: { id, ...this.baseWhere(schoolId) },
      include: this.defaultInclude,
    }) as Promise<StudentBusWithRelations | null>;
  }

  async findByStudentAndRoute(
    studentId: string,
    routeId: string,
    tx?: PrismaTransaction,
  ): Promise<StudentBusRoutes | null> {
    const client = tx || this.prisma;
    return client.studentBusRoutes.findFirst({
      where: { studentId, busRouteId: routeId },
    });
  }

  async findByRouteId(
    routeId: string,
    schoolId: string,
    tx?: PrismaTransaction,
  ): Promise<StudentBusWithRelations[]> {
    const client = tx || this.prisma;
    return client.studentBusRoutes.findMany({
      where: { busRouteId: routeId, ...this.baseWhere(schoolId) },
      include: this.defaultInclude,
      orderBy: { students: { users: { fullName: 'asc' } } },
    }) as Promise<StudentBusWithRelations[]>;
  }

  async findByStudentId(
    studentId: string,
    schoolId: string,
    tx?: PrismaTransaction,
  ): Promise<StudentBusWithRelations[]> {
    const client = tx || this.prisma;
    return client.studentBusRoutes.findMany({
      where: { studentId, ...this.baseWhere(schoolId) },
      include: this.defaultInclude,
    }) as Promise<StudentBusWithRelations[]>;
  }

  async update(
    id: string,
    data: Prisma.StudentBusRoutesUpdateInput,
    tx?: PrismaTransaction,
  ): Promise<StudentBusRoutes> {
    const client = tx || this.prisma;
    return client.studentBusRoutes.update({
      where: { id },
      data,
    });
  }

  async softDelete(
    id: string,
    deletedBy: string,
    tx?: PrismaTransaction,
  ): Promise<StudentBusRoutes> {
    const client = tx || this.prisma;
    return client.studentBusRoutes.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy,
      },
    });
  }

  async hardDelete(id: string, tx?: PrismaTransaction): Promise<StudentBusRoutes> {
    const client = tx || this.prisma;
    return client.studentBusRoutes.delete({ where: { id } });
  }

  async bulkCreate(
    assignments: Array<{
      schoolId: string;
      studentId: string;
      busRouteId: string;
      pickupPoint?: string;
      pickupPointAr?: string;
      pickupTime?: string;
      dropoffPoint?: string;
      dropoffPointAr?: string;
      dropoffTime?: string;
    }>,
    tx?: PrismaTransaction,
  ): Promise<number> {
    const client = tx || this.prisma;
    const result = await client.studentBusRoutes.createMany({
      data: assignments.map((a) => ({
        schoolId: a.schoolId,
        studentId: a.studentId,
        busRouteId: a.busRouteId,
        pickupPoint: a.pickupPoint,
        pickupPointAr: a.pickupPointAr,
        pickupTime: a.pickupTime,
        dropoffPoint: a.dropoffPoint,
        dropoffPointAr: a.dropoffPointAr,
        dropoffTime: a.dropoffTime,
      })),
      skipDuplicates: true,
    });
    return result.count;
  }

  async countByRoute(routeId: string, schoolId: string, tx?: PrismaTransaction): Promise<number> {
    const client = tx || this.prisma;
    return client.studentBusRoutes.count({
      where: { busRouteId: routeId, ...this.baseWhere(schoolId) },
    });
  }
}
