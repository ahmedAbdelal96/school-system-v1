import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AuditLogsService } from '../../../platform/audit-logs/audit-logs.service';
import { AuditAction, AuditEntity } from '../../../platform/audit-logs/dto';
import { ClassQueryService } from '../../../academics/classes/services/class-query.service';
import { StudentQueryService } from '../services/student-query.service';
import { pendingPlacementWhere } from './pending-placement-where';
import {
  AssignStudentPlacementDto,
  BulkAssignStudentPlacementDto,
  MoveStudentPlacementDto,
  PendingPlacementQueryDto,
  RemoveStudentPlacementDto,
} from './student-placement.dto';
import {
  assertAcademicYearCommandAllowed,
  isCurrentAcademicYear,
} from '../student-academic-policy';

type PlacementAction = 'assign' | 'move' | 'remove';

@Injectable()
export class StudentPlacementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly studentQueryService: StudentQueryService,
    private readonly classQueryService: ClassQueryService,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  async getPending(schoolId: string, query: PendingPlacementQueryDto) {
    await this.validateAcademicContext(
      this.prisma,
      schoolId,
      query.academicYearId,
      query.gradeLevelId,
    );
    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const search = query.search?.trim();
    const where: any = {
      ...pendingPlacementWhere(schoolId, query.academicYearId, query.gradeLevelId),
      students: {
        isDeleted: false,
        ...(search
          ? {
              OR: [
                { studentCode: { contains: search, mode: 'insensitive' } },
                { admissionNumber: { contains: search, mode: 'insensitive' } },
                {
                  users: {
                    OR: [
                      { fullName: { contains: search, mode: 'insensitive' } },
                      { nameAr: { contains: search, mode: 'insensitive' } },
                    ],
                  },
                },
              ],
            }
          : {}),
      },
    };
    const [data, total] = await Promise.all([
      this.prisma.studentAcademicYears.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          students: { include: { users: { select: { id: true, fullName: true, nameAr: true } } } },
        },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
      this.prisma.studentAcademicYears.count({ where }),
    ]);
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
    return {
      data,
      meta: { page, limit, total, totalPages, hasNextPage: page < totalPages },
    };
  }

  async getClasses(schoolId: string, query: PendingPlacementQueryDto) {
    await this.validateAcademicContext(
      this.prisma,
      schoolId,
      query.academicYearId,
      query.gradeLevelId,
    );
    const classes = await this.prisma.classes.findMany({
      where: { schoolId, gradeLevelId: query.gradeLevelId, isDeleted: false },
      orderBy: { name: 'asc' },
    });
    return Promise.all(
      classes.map(async (classRow) => {
        const occupancy = await this.prisma.studentAcademicYears.count({
          where: {
            schoolId,
            academicYearId: query.academicYearId,
            classId: classRow.id,
            placementStatus: 'assigned',
          },
        });
        return {
          ...classRow,
          occupancy,
          remainingSeats:
            classRow.maxStudents === null ? null : Math.max(classRow.maxStudents - occupancy, 0),
        };
      }),
    );
  }

  async getEnrollment(schoolId: string, studentId: string, academicYearId: string) {
    const enrollment = await this.prisma.studentAcademicYears.findFirst({
      where: { schoolId, studentId, academicYearId },
      include: {
        students: { include: { users: { select: { id: true, fullName: true, nameAr: true } } } },
        academicYears: true,
        gradeLevels: true,
        classes: true,
      },
    });
    return enrollment;
  }

  async getAllEnrollments(schoolId: string, studentId: string) {
    return this.prisma.studentAcademicYears.findMany({
      where: { schoolId, studentId },
      include: {
        academicYears: true,
        gradeLevels: true,
        classes: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async enroll(schoolId: string, dto: any, actorId?: string) {
    return this.prisma.$transaction(async (tx) => {
      const context = await this.validateAcademicContext(
        tx,
        schoolId,
        dto.academicYearId,
        dto.gradeLevelId,
        dto.classId,
      );
      assertAcademicYearCommandAllowed(context.year, dto.reason);
      if (dto.classId) await this.lockClass(tx, dto.classId, schoolId);
      await this.lockStudent(tx, dto.studentId, schoolId);
      const student = await tx.students.findFirst({
        where: { id: dto.studentId, schoolId, isDeleted: false },
        select: { id: true, status: true },
      });
      if (!student) throw new NotFoundException('Student does not belong to this school');
      if (!['Active', 'Inactive'].includes(student.status)) {
        throw new ConflictException('Student lifecycle state does not allow enrollment');
      }
      if (dto.classId) {
        await this.assertCapacity(
          tx,
          schoolId,
          dto.academicYearId,
          dto.classId,
          1,
          context.classRow.maxStudents,
        );
      }
      const existing = await tx.studentAcademicYears.findFirst({
        where: { schoolId, studentId: dto.studentId, academicYearId: dto.academicYearId },
      });
      if (existing)
        throw new ConflictException('Student is already enrolled in this academic year');

      const effectiveDate = this.validateEffectiveDate(dto.effectiveDate, context.year);
      const placementStatus = dto.classId ? 'assigned' : 'pending';
      let enrollment: any;
      try {
        enrollment = await tx.studentAcademicYears.create({
          data: {
            studentId: dto.studentId,
            schoolId,
            academicYearId: dto.academicYearId,
            gradeLevelId: dto.gradeLevelId,
            classId: dto.classId ?? null,
            status: student.status,
            placementStatus,
          },
          include: { academicYears: true, gradeLevels: true, classes: true },
        });
      } catch (error) {
        const errorCode =
          error && typeof error === 'object' && 'code' in error ? error.code : undefined;
        if (errorCode === 'P2002') {
          throw new ConflictException('Student is already enrolled in this academic year');
        }
        throw error;
      }

      if (isCurrentAcademicYear(context.year)) {
        await tx.students.update({
          where: { id: dto.studentId },
          data: {
            gradeLevelId: dto.gradeLevelId,
            classId: dto.classId ?? null,
            admissionStatus: 'enrolled',
          },
        });
      } else {
        await tx.students.update({
          where: { id: dto.studentId },
          data: { admissionStatus: 'enrolled' },
        });
      }

      if (dto.classId) {
        await tx.studentPlacementHistory.create({
          data: {
            studentId: dto.studentId,
            schoolId,
            academicYearId: dto.academicYearId,
            gradeLevelId: dto.gradeLevelId,
            previousClassId: null,
            newClassId: dto.classId,
            action: 'assign',
            reason: dto.reason || null,
            effectiveDate,
            actorId: actorId || null,
          },
        });
      }
      return enrollment;
    });
  }

  async getHistory(schoolId: string, studentId: string, academicYearId: string) {
    return this.prisma.studentPlacementHistory.findMany({
      where: { schoolId, studentId, academicYearId },
      include: {
        previousClasses: true,
        newClasses: true,
        actors: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async assign(schoolId: string, dto: AssignStudentPlacementDto, actorId?: string) {
    const result = await this.prisma.$transaction(async (tx) => {
      const context = await this.validateAcademicContext(
        tx,
        schoolId,
        dto.academicYearId,
        dto.gradeLevelId,
        dto.classId,
      );
      assertAcademicYearCommandAllowed(context.year, dto.reason);
      await this.lockClass(tx, dto.classId, schoolId);
      await this.lockStudent(tx, dto.studentId, schoolId);
      const enrollment = await this.lockEnrollment(tx, schoolId, dto.studentId, dto.academicYearId);
      this.assertEnrollment(enrollment, dto.gradeLevelId, 'assign');
      if (!['pending', 'second_round'].includes(enrollment.placementStatus) || enrollment.classId) {
        throw new ConflictException('Student enrollment is already assigned');
      }
      const effectiveDate = this.validateEffectiveDate(dto.effectiveDate, context.year);
      await this.assertCapacity(
        tx,
        schoolId,
        dto.academicYearId,
        dto.classId,
        1,
        context.classRow.maxStudents,
      );
      return this.applyPlacement(
        tx,
        enrollment,
        schoolId,
        dto.gradeLevelId,
        dto.classId,
        'assign',
        dto.reason,
        effectiveDate,
        actorId,
        context.year,
      );
    });
    await this.afterPlacement(
      result.studentId,
      schoolId,
      result.previousClassId,
      result.newClassId,
      actorId,
      'assign',
      result,
    );
    return result;
  }

  async move(schoolId: string, dto: MoveStudentPlacementDto, actorId?: string) {
    const result = await this.prisma.$transaction(async (tx) => {
      const context = await this.validateAcademicContext(
        tx,
        schoolId,
        dto.academicYearId,
        dto.gradeLevelId,
        dto.classId,
      );
      assertAcademicYearCommandAllowed(context.year, dto.reason);
      await this.lockClass(tx, dto.classId, schoolId);
      await this.lockStudent(tx, dto.studentId, schoolId);
      const enrollment = await this.lockEnrollment(tx, schoolId, dto.studentId, dto.academicYearId);
      this.assertEnrollment(enrollment, dto.gradeLevelId, 'move');
      if (enrollment.placementStatus !== 'assigned' || !enrollment.classId) {
        throw new ConflictException('Student enrollment has no assigned class');
      }
      if (enrollment.classId === dto.classId)
        throw new ConflictException('Student is already in this class');
      const effectiveDate = this.validateEffectiveDate(dto.effectiveDate, context.year, true);
      await this.assertCapacity(
        tx,
        schoolId,
        dto.academicYearId,
        dto.classId,
        1,
        context.classRow.maxStudents,
      );
      return this.applyPlacement(
        tx,
        enrollment,
        schoolId,
        dto.gradeLevelId,
        dto.classId,
        'move',
        dto.reason,
        effectiveDate,
        actorId,
        context.year,
      );
    });
    await this.afterPlacement(
      result.studentId,
      schoolId,
      result.previousClassId,
      result.newClassId,
      actorId,
      'move',
      result,
    );
    return result;
  }

  async remove(schoolId: string, dto: RemoveStudentPlacementDto, actorId?: string) {
    const result = await this.prisma.$transaction(async (tx) => {
      const context = await this.validateAcademicContext(
        tx,
        schoolId,
        dto.academicYearId,
        dto.gradeLevelId,
      );
      assertAcademicYearCommandAllowed(context.year, dto.reason);
      await this.lockStudent(tx, dto.studentId, schoolId);
      const enrollment = await this.lockEnrollment(tx, schoolId, dto.studentId, dto.academicYearId);
      this.assertEnrollment(enrollment, dto.gradeLevelId, 'remove');
      if (enrollment.placementStatus !== 'assigned' || !enrollment.classId) {
        throw new ConflictException('Student enrollment has no assigned class');
      }
      const effectiveDate = this.validateEffectiveDate(dto.effectiveDate, context.year, true);
      return this.applyPlacement(
        tx,
        enrollment,
        schoolId,
        dto.gradeLevelId,
        null,
        'remove',
        dto.reason,
        effectiveDate,
        actorId,
        context.year,
      );
    });
    await this.afterPlacement(
      result.studentId,
      schoolId,
      result.previousClassId,
      result.newClassId,
      actorId,
      'remove',
      result,
    );
    return result;
  }

  async bulkAssign(schoolId: string, dto: BulkAssignStudentPlacementDto, actorId?: string) {
    const result = await this.prisma.$transaction(async (tx) => {
      const context = await this.validateAcademicContext(
        tx,
        schoolId,
        dto.academicYearId,
        dto.gradeLevelId,
        dto.classId,
      );
      assertAcademicYearCommandAllowed(context.year, dto.reason);
      await this.lockClass(tx, dto.classId, schoolId);
      const uniqueStudentIds = [...new Set(dto.studentIds)];
      if (uniqueStudentIds.length !== dto.studentIds.length)
        throw new ConflictException('Duplicate students are not allowed');
      const enrollments = await tx.studentAcademicYears.findMany({
        where: {
          schoolId,
          academicYearId: dto.academicYearId,
          studentId: { in: uniqueStudentIds },
        },
      });
      if (enrollments.length !== uniqueStudentIds.length)
        throw new NotFoundException('One or more student enrollments were not found');
      for (const studentId of uniqueStudentIds.sort()) {
        await this.lockStudent(tx, studentId, schoolId);
      }
      for (const enrollment of enrollments) {
        this.assertEnrollment(enrollment, dto.gradeLevelId, 'assign');
        if (!['pending', 'second_round'].includes(enrollment.placementStatus) || enrollment.classId)
          throw new ConflictException('All students must be pending placement');
      }
      const effectiveDate = this.validateEffectiveDate(dto.effectiveDate, context.year);
      await this.assertCapacity(
        tx,
        schoolId,
        dto.academicYearId,
        dto.classId,
        enrollments.length,
        context.classRow.maxStudents,
      );
      const results: any[] = [];
      for (const enrollment of enrollments) {
        results.push(
          await this.applyPlacement(
            tx,
            enrollment,
            schoolId,
            dto.gradeLevelId,
            dto.classId,
            'assign',
            dto.reason,
            effectiveDate,
            actorId,
            context.year,
          ),
        );
      }
      return {
        assigned: results.length,
        classId: dto.classId,
        studentIds: uniqueStudentIds,
        movements: results,
      };
    });
    await this.afterBulkPlacement(result, schoolId, actorId);
    return result;
  }

  private async validateAcademicContext(
    client: any,
    schoolId: string,
    academicYearId: string,
    gradeLevelId: string,
    classId?: string,
  ) {
    const [year, grade] = await Promise.all([
      client.academicYears.findFirst({ where: { id: academicYearId, schoolId, deletedAt: null } }),
      client.gradeLevels.findFirst({ where: { id: gradeLevelId, schoolId, isDeleted: false } }),
    ]);
    if (!year) throw new ForbiddenException('Academic year does not belong to this school');
    if (!grade) throw new ForbiddenException('Grade level does not belong to this school');
    let classRow: any = null;
    if (classId) {
      classRow = await client.classes.findFirst({
        where: { id: classId, schoolId, gradeLevelId, isDeleted: false },
      });
      if (!classRow)
        throw new ForbiddenException('Class does not belong to the selected grade and school');
    }
    return { year, grade, classRow };
  }

  private async lockClass(tx: any, classId: string, schoolId: string) {
    await tx.$queryRaw`SELECT "_id" FROM "classes" WHERE "_id" = ${classId}::uuid AND "schoolId" = ${schoolId}::uuid AND "isDeleted" = false FOR UPDATE`;
  }

  private async lockStudent(tx: any, studentId: string, schoolId: string) {
    await tx.$queryRaw`
      SELECT "_id" FROM "students"
      WHERE "_id" = ${studentId}::uuid
        AND "schoolId" = ${schoolId}::uuid
        AND "isDeleted" = false
      FOR UPDATE
    `;
  }

  private async lockEnrollment(
    tx: any,
    schoolId: string,
    studentId: string,
    academicYearId: string,
  ) {
    const enrollment = await tx.studentAcademicYears.findFirst({
      where: { schoolId, studentId, academicYearId },
    });
    if (!enrollment) throw new NotFoundException('Student enrollment not found');
    await tx.$queryRaw`SELECT "_id" FROM "studentAcademicYears" WHERE "_id" = ${enrollment.id}::uuid FOR UPDATE`;
    const locked = await tx.studentAcademicYears.findUnique({ where: { id: enrollment.id } });
    if (!locked) throw new NotFoundException('Student enrollment not found');
    return locked;
  }

  private assertEnrollment(enrollment: any, gradeLevelId: string, action: PlacementAction) {
    if (enrollment.gradeLevelId !== gradeLevelId)
      throw new ConflictException('Enrollment grade does not match the selected grade');
    if (!['assign', 'move', 'remove'].includes(action))
      throw new BadRequestException('Unsupported placement action');
  }

  private validateEffectiveDate(value: string | undefined, year: any, required = false) {
    if (!value && required) throw new BadRequestException('Reason and effective date are required');
    const defaultDate = new Date(year.startDate).toISOString();
    const date = new Date(`${(value || defaultDate).slice(0, 10)}T00:00:00.000Z`);
    if (
      Number.isNaN(date.getTime()) ||
      date < new Date(year.startDate) ||
      date > new Date(year.endDate)
    ) {
      throw new BadRequestException('Effective date must be inside the academic year');
    }
    return date;
  }

  private async assertCapacity(
    tx: any,
    schoolId: string,
    academicYearId: string,
    classId: string,
    additional: number,
    maxStudents: number | null,
  ) {
    if (maxStudents === null) return;
    const occupancy = await tx.studentAcademicYears.count({
      where: { schoolId, academicYearId, classId, placementStatus: 'assigned' },
    });
    if (occupancy + additional > maxStudents)
      throw new ConflictException('Selected class is at capacity');
  }

  private async applyPlacement(
    tx: any,
    enrollment: any,
    schoolId: string,
    gradeLevelId: string,
    newClassId: string | null,
    action: PlacementAction,
    reason: string | undefined,
    effectiveDate: Date,
    actorId?: string,
    academicYear?: any,
  ) {
    if ((action === 'move' || action === 'remove') && !reason)
      throw new BadRequestException('Reason is required for class movement');
    const updatedEnrollment = await tx.studentAcademicYears.update({
      where: { id: enrollment.id },
      data: {
        gradeLevelId,
        classId: newClassId,
        placementStatus: newClassId ? 'assigned' : 'pending',
      },
    });
    if (academicYear && isCurrentAcademicYear(academicYear)) {
      await tx.students.update({
        where: { id: enrollment.studentId },
        data: { gradeLevelId, classId: newClassId },
      });
    }
    await tx.studentPlacementHistory.create({
      data: {
        studentId: enrollment.studentId,
        schoolId,
        academicYearId: enrollment.academicYearId,
        gradeLevelId,
        previousClassId: enrollment.classId,
        newClassId,
        action,
        reason: reason || null,
        effectiveDate,
        actorId: actorId || null,
      },
    });
    return {
      studentId: enrollment.studentId,
      schoolId,
      academicYearId: enrollment.academicYearId,
      gradeLevelId,
      previousClassId: enrollment.classId,
      newClassId,
      placementStatus: updatedEnrollment.placementStatus,
    };
  }

  private async afterPlacement(
    studentId: string,
    schoolId: string,
    previousClassId: string | null,
    newClassId: string | null,
    actorId: string | undefined,
    action: PlacementAction,
    result: any,
  ) {
    await Promise.all([
      this.studentQueryService.clearCache(
        studentId,
        schoolId,
        previousClassId || undefined,
        result.gradeLevelId,
      ),
      previousClassId
        ? this.classQueryService.clearCache(previousClassId, schoolId)
        : Promise.resolve(),
      newClassId ? this.classQueryService.clearCache(newClassId, schoolId) : Promise.resolve(),
      this.auditLogsService.createAuditLog({
        userId: actorId,
        action: AuditAction.UPDATE,
        entity: AuditEntity.STUDENT,
        entityId: studentId,
        metadata: {
          placementAction: action,
          previousClassId,
          newClassId,
          academicYearId: result.academicYearId,
        },
      }),
    ]);
  }

  private async afterBulkPlacement(result: any, schoolId: string, actorId?: string) {
    await Promise.all([
      this.studentQueryService.clearAllCache(),
      this.classQueryService.clearCache(result.classId, schoolId),
      this.auditLogsService.createAuditLog({
        userId: actorId,
        action: AuditAction.UPDATE,
        entity: AuditEntity.STUDENT,
        metadata: {
          placementAction: 'assign',
          classId: result.classId,
          studentIds: result.studentIds,
          count: result.assigned,
        },
      }),
    ]);
  }
}
