import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { BusRepository } from '../repositories/bus.repository';
import { RouteRepository } from '../repositories/route.repository';
import { StudentBusRepository } from '../repositories/student-bus.repository';
import { SupervisorRepository } from '../repositories/supervisor.repository';

@Injectable()
export class TransportValidationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly busRepo: BusRepository,
    private readonly routeRepo: RouteRepository,
    private readonly studentBusRepo: StudentBusRepository,
    private readonly supervisorRepo: SupervisorRepository,
  ) {}

  // ===== BUS VALIDATIONS =====

  async validateBusExists(busId: string, schoolId: string): Promise<void> {
    const bus = await this.busRepo.findById(busId, schoolId);
    if (!bus) {
      throw new NotFoundException('Bus not found');
    }
  }

  async validateBusNumberUnique(
    busNumber: string,
    schoolId: string,
    excludeId?: string,
  ): Promise<void> {
    const existing = await this.busRepo.findByBusNumber(busNumber, schoolId);
    if (existing && existing.id !== excludeId) {
      throw new BadRequestException(`Bus with number "${busNumber}" already exists in this school`);
    }
  }

  async validateBusCanBeDeleted(busId: string, schoolId: string): Promise<void> {
    const routes = await this.routeRepo.findByBusId(busId, schoolId);
    if (routes.length > 0) {
      throw new BadRequestException(
        'Cannot delete bus that has assigned routes. Remove routes first.',
      );
    }
  }

  async validateDriverExists(driverId: string, schoolId: string): Promise<void> {
    const driver = await this.prisma.users.findFirst({
      where: { id: driverId, schoolId, isDeleted: false, status: 'Active', roles: { name: 'BusDriver', isDeleted: false } },
    });
    if (!driver) {
      throw new BadRequestException('Invalid driver ID');
    }
  }

  // ===== ROUTE VALIDATIONS =====

  async validateRouteExists(routeId: string, schoolId: string): Promise<void> {
    const route = await this.routeRepo.findById(routeId, schoolId);
    if (!route) {
      throw new NotFoundException('Route not found');
    }
  }

  async validateRouteCanBeDeleted(routeId: string): Promise<void> {
    const hasStudents = await this.routeRepo.hasStudents(routeId);
    if (hasStudents) {
      throw new BadRequestException(
        'Cannot delete route that has assigned students. Remove students first.',
      );
    }
  }

  async validateBusBelongsToSchool(busId: string, schoolId: string): Promise<void> {
    const bus = await this.busRepo.findById(busId, schoolId);
    if (!bus) {
      throw new BadRequestException('Invalid bus ID or bus does not belong to this school');
    }
  }

  // ===== STUDENT ASSIGNMENT VALIDATIONS =====

  async validateStudentExists(studentId: string, schoolId: string): Promise<void> {
    const student = await this.prisma.students.findFirst({
      where: { id: studentId, schoolId },
    });
    if (!student) {
      throw new BadRequestException('Invalid student ID or student does not belong to this school');
    }
  }

  async validateStudentNotAssignedToRoute(studentId: string, routeId: string): Promise<void> {
    const existing = await this.studentBusRepo.findByStudentAndRoute(studentId, routeId);
    if (existing) {
      throw new BadRequestException('Student is already assigned to this route');
    }
  }

  async validateStudentAssignmentExists(
    studentId: string,
    routeId: string,
    schoolId: string,
  ): Promise<string> {
    const assignment = await this.prisma.studentBusRoutes.findFirst({
      where: { studentId, busRouteId: routeId, schoolId, isDeleted: false },
    });
    if (!assignment) {
      throw new NotFoundException('Student assignment not found');
    }
    return assignment.id;
  }

  // ===== SUPERVISOR VALIDATIONS =====

  async validateSupervisorUserExists(supervisorId: string): Promise<void> {
    const user = await this.prisma.users.findFirst({
      where: { id: supervisorId },
    });
    if (!user) {
      throw new BadRequestException('Invalid supervisor user ID');
    }
  }

  async validateSupervisorNotAssigned(busId: string, supervisorId: string): Promise<void> {
    const existing = await this.supervisorRepo.findByBusAndSupervisor(busId, supervisorId);
    if (existing) {
      throw new BadRequestException('This supervisor is already assigned to this bus');
    }
  }

  async validateSupervisorExists(supervisorId: string, schoolId: string): Promise<void> {
    const supervisor = await this.supervisorRepo.findById(supervisorId, schoolId);
    if (!supervisor) {
      throw new NotFoundException('Supervisor assignment not found');
    }
  }

  // ===== CAPACITY VALIDATIONS =====

  async validateBusCapacity(
    busId: string,
    schoolId: string,
    additionalStudents = 1,
  ): Promise<void> {
    const bus = await this.busRepo.findById(busId, schoolId, { routes: true });
    if (!bus || !bus.capacity) return; // No capacity limit

    // Count total students across all routes for this bus
    let totalStudents = 0;
    if (bus.busRoutes) {
      for (const route of bus.busRoutes) {
        totalStudents += route._count?.studentBusRoutes || 0;
      }
    }

    if (totalStudents + additionalStudents > bus.capacity) {
      throw new BadRequestException(
        `Bus capacity exceeded. Current: ${totalStudents}, Capacity: ${bus.capacity}`,
      );
    }
  }

  // ===== COMPLEX VALIDATIONS =====

  async validateBulkAssignment(
    assignments: Array<{ studentId: string; routeId: string }>,
    schoolId: string,
  ): Promise<void> {
    for (const assignment of assignments) {
      await this.validateStudentExists(assignment.studentId, schoolId);
      await this.validateRouteExists(assignment.routeId, schoolId);
    }
  }
}
