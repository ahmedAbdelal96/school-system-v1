import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';

@Injectable()
export class DriverRoutesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(schoolId: string, driverId: string) {
    if (!schoolId || !driverId) throw new ForbiddenException('School and driver context required');
    return this.prisma.busRoutes.findMany({
      where: { schoolId, isDeleted: false, isActive: true, buses: { schoolId, busDriverId: driverId, isDeleted: false } },
      select: { id: true, name: true, nameAr: true, buses: { select: { busNumber: true } } },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }

  async roster(schoolId: string, driverId: string, routeId: string) {
    if (!schoolId || !driverId) throw new ForbiddenException('School and driver context required');
    const route = await this.prisma.busRoutes.findFirst({
      where: { id: routeId, schoolId, isDeleted: false, isActive: true, buses: { schoolId, busDriverId: driverId, isDeleted: false } },
      select: { id: true, name: true, nameAr: true, buses: { select: { busNumber: true } } },
    });
    if (!route) throw new NotFoundException('Route not found');
    const assignments = await this.prisma.studentBusRoutes.findMany({
      where: { schoolId, busRouteId: route.id, isDeleted: false, students: { schoolId, isDeleted: false, users: { schoolId } } },
      select: { id: true, students: { select: { studentCode: true, users: { select: { fullName: true, nameAr: true } } } } },
      orderBy: { id: 'asc' },
    });
    return { route, students: assignments.filter(row => row.students?.users).map(row => ({
      id: row.id, studentCode: row.students!.studentCode, fullName: row.students!.users!.fullName, nameAr: row.students!.users!.nameAr,
    })) };
  }
}
