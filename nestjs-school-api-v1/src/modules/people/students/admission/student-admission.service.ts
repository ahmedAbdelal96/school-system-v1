import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { WalletService } from '../../../operations/wallet/wallet.service';
import { CountersService } from '../../../platform/counters/counters.service';
import { SubscriptionService } from '../../../platform/platform-ops/subscription.service';
import { isCurrentAcademicYear } from '../student-academic-policy';
import { randomUUID } from 'crypto';
import * as bcrypt from 'bcrypt';
import { Prisma } from '@prisma/client';
import {
  CreateStudentAdmissionDto,
  CheckStudentAdmissionDuplicatesDto,
  StudentAdmissionStatus,
} from './dto/student-admission.dto';

const transitions: Record<StudentAdmissionStatus, StudentAdmissionStatus[]> = {
  draft: ['pending_documents', 'enrolled'],
  pending_documents: ['enrolled', 'withdrawn'],
  enrolled: ['withdrawn', 'graduated'],
  withdrawn: [],
  graduated: [],
};

@Injectable()
export class StudentAdmissionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly walletService: WalletService,
    private readonly countersService: CountersService,
    @Optional() private readonly subscriptions?: SubscriptionService,
  ) {}

  async checkDuplicates(schoolId: string, dto: CheckStudentAdmissionDuplicatesDto, tx?: Prisma.TransactionClient) {
    const db = tx ?? this.prisma;
    const nationalId = dto.nationalId?.trim();
    const admissionNumber = dto.admissionNumber?.trim();
    const [emailUser, nationalIdStudent, admissionNumberStudent] = await Promise.all([
      dto.email
        ? db.users.findUnique({
            where: { email: dto.email.trim().toLowerCase() },
            include: { students: true },
          })
        : null,
      nationalId
        ? db.students.findFirst({
            where: { schoolId, nationalId, isDeleted: false },
          })
        : null,
      admissionNumber
        ? db.students.findFirst({
            where: { schoolId, admissionNumber, isDeleted: false },
          })
        : null,
    ]);
    return {
      email: Boolean(emailUser),
      nationalId: Boolean(nationalIdStudent),
      admissionNumber: Boolean(admissionNumberStudent),
    };
  }

  async create(schoolId: string, dto: CreateStudentAdmissionDto, createdBy?: string) {
    dto = {
      ...dto,
      fullName: dto.fullName?.trim() ?? '',
      nationalId: dto.nationalId?.trim() || undefined,
      admissionNumber: dto.admissionNumber?.trim() || undefined,
    };
    if (!dto.fullName) throw new BadRequestException('Student name is required');
    // Plan limit: refuse in Arabic before creating anything.
    await this.subscriptions?.assertCanAdd(schoolId, 'students', 1);
    if (dto.admissionKey) {
      const existing = await this.prisma.students.findUnique({
        where: { admissionKey: dto.admissionKey },
      });
      if (existing && existing.schoolId === schoolId)
        return { student: existing, idempotent: true };
      if (existing) throw new ForbiddenException('Admission key belongs to another school');
    }

    // 1. Validate Academic Combination Rules
    const hasYear = Boolean(dto.academicYearId);
    const hasGrade = Boolean(dto.gradeLevelId);
    const hasClass = Boolean(dto.classId);

    if (hasYear && !hasGrade) {
      throw new BadRequestException('Grade level is required when academic year is selected');
    }
    if (hasGrade && !hasYear) {
      throw new BadRequestException('Academic year is required when grade level is selected');
    }
    if (hasClass && (!hasYear || !hasGrade)) {
      throw new BadRequestException(
        'Academic year and grade level are required when class is selected',
      );
    }

    // 2. Validate Tenant Entities
    const school = await this.prisma.schools.findUnique({ where: { id: schoolId } });
    if (!school || school.isDeleted) throw new NotFoundException('School not found');

    let year: any = null;
    let grade: any = null;
    let classRow: any = null;

    if (hasYear) {
      year = await this.prisma.academicYears.findFirst({
        where: { id: dto.academicYearId, schoolId, status: 'active', deletedAt: null },
      });
      if (!year)
        throw new BadRequestException('An active academic year from this school is required');
    }

    if (hasGrade) {
      grade = await this.prisma.gradeLevels.findFirst({
        where: { id: dto.gradeLevelId, schoolId, isDeleted: false },
      });
      if (!grade) throw new BadRequestException('Grade level does not belong to this school');
    }

    if (hasClass) {
      classRow = await this.prisma.classes.findFirst({
        where: { id: dto.classId, schoolId, gradeLevelId: dto.gradeLevelId, isDeleted: false },
      });
      if (!classRow)
        throw new BadRequestException('Class does not belong to the selected grade and school');

    }

    const requestedStatus =
      dto.admissionStatus ?? (hasClass ? 'enrolled' : hasYear ? 'pending_documents' : 'draft');
    const placementStatus = hasClass ? 'assigned' : 'pending';
    const updatesCurrentProjection = hasYear && year ? isCurrentAcademicYear(year) : false;

    const duplicate = await this.checkDuplicates(schoolId, dto);
    if (duplicate.email || duplicate.nationalId || duplicate.admissionNumber)
      throw new ConflictException({ message: 'Student already exists', duplicate });

    for (const guardian of dto.guardians ?? []) {
      if (guardian.create) {
        const existingGuardianUser = await this.prisma.users.findUnique({
          where: { email: guardian.create.email.trim().toLowerCase() },
          include: { parents: true },
        });
        if (existingGuardianUser)
          throw new ConflictException({
            message: 'Guardian already exists; select the existing parent instead',
            parentId: existingGuardianUser.id,
          });
      }
    }

    return this.prisma.$transaction(async (tx) => {
      // Coordinate admission writers within the school before rechecking identity.
      await tx.$queryRaw`SELECT "_id" FROM "schools" WHERE "_id" = ${schoolId}::uuid FOR UPDATE`;
      if (dto.admissionKey) {
        const existing = await tx.students.findUnique({ where: { admissionKey: dto.admissionKey } });
        if (existing && existing.schoolId === schoolId) return { student: existing, idempotent: true };
        if (existing) throw new ForbiddenException('Admission key belongs to another school');
      }
      const currentDuplicate = await this.checkDuplicates(schoolId, dto, tx);
      if (currentDuplicate.email || currentDuplicate.nationalId || currentDuplicate.admissionNumber)
        throw new ConflictException({ message: 'Student already exists', duplicate: currentDuplicate });
      if (hasClass && dto.classId && dto.academicYearId) {
        // Share the class lock and academic-year occupancy used by placement.
        await tx.$queryRaw`SELECT "_id" FROM "classes" WHERE "_id" = ${dto.classId}::uuid AND "schoolId" = ${schoolId}::uuid AND "isDeleted" = false FOR UPDATE`;
        const lockedClass = await tx.classes.findFirst({
          where: { id: dto.classId, schoolId, gradeLevelId: dto.gradeLevelId, isDeleted: false },
        });
        if (!lockedClass) throw new ConflictException('Selected class is no longer available');
        if (lockedClass.maxStudents !== null) {
          const occupancy = await tx.studentAcademicYears.count({
            where: { schoolId, academicYearId: dto.academicYearId, classId: dto.classId, placementStatus: 'assigned' },
          });
          if (occupancy >= lockedClass.maxStudents)
            throw new ConflictException('Selected class is at capacity');
        }
      }
      const studentRole = await tx.roles.findFirst({ where: { name: 'Student' } });
      if (!studentRole) throw new BadRequestException('Student role is not configured');
      const studentUser = await tx.users.create({
        data: {
          fullName: dto.fullName,
          nameAr: dto.nameAr,
          email: dto.email?.trim().toLowerCase(),
          phone: dto.phone,
          passwordHash: await bcrypt.hash(randomUUID(), 10),
          roleId: studentRole.id,
          schoolId,
          createdBy,
        },
      });

      const student = await tx.students.create({
        data: {
          userId: studentUser.id,
          schoolId,
          gradeLevelId: updatesCurrentProjection ? (dto.gradeLevelId ?? null) : null,
          classId: updatesCurrentProjection ? (dto.classId ?? null) : null,
          status: 'Active',
          admissionStatus: requestedStatus,
          admissionKey: dto.admissionKey,
          birthDate: dto.birthDate ? new Date(dto.birthDate) : undefined,
          gender: dto.gender,
          nationality: dto.nationality,
          address: dto.address,
          nationalId: dto.nationalId,
          admissionNumber: dto.admissionNumber,
        } as any,
      });

      await this.walletService.ensureWalletForStudent(student.id, schoolId, createdBy, tx as any);
      await this.countersService.incrementCounters(
        schoolId,
        'students',
        { total: 1, [requestedStatus]: 1 },
        'list',
        tx as any,
      );

      let enrollment: any = null;
      if (hasYear && dto.academicYearId) {
        const existingEnrollment = await tx.studentAcademicYears.findFirst({
          where: { studentId: student.id, academicYearId: dto.academicYearId },
        });
        if (existingEnrollment) {
          throw new ConflictException('Student is already enrolled in this academic year');
        }

        enrollment = await tx.studentAcademicYears.create({
          data: {
            studentId: student.id,
            schoolId,
            academicYearId: dto.academicYearId,
            gradeLevelId: dto.gradeLevelId,
            classId: dto.classId ?? null,
            status: 'Active',
            placementStatus,
          } as any,
        });
      }

      for (const guardian of dto.guardians ?? []) {
        let parentUserId = guardian.parentId;
        if (guardian.create) {
          const parentRole = await tx.roles.findFirst({ where: { name: 'Parent' } });
          if (!parentRole) throw new BadRequestException('Parent role is not configured');
          const parentUser = await tx.users.create({
            data: {
              fullName: guardian.create.fullName,
              nameAr: guardian.create.nameAr,
              email: guardian.create.email.trim().toLowerCase(),
              phone: guardian.create.phone,
              passwordHash: await bcrypt.hash(randomUUID(), 10),
              roleId: parentRole.id,
              schoolId,
              createdBy,
            },
          });
          await tx.parents.create({
            data: { userId: parentUser.id, schoolId, relationship: guardian.relationship },
          });
          parentUserId = parentUser.id;
        }
        if (!parentUserId)
          throw new BadRequestException('Each guardian needs an existing parent or inline details');
        const parent = await tx.parents.findFirst({
          where: { userId: parentUserId, schoolId, isDeleted: false },
        });
        if (!parent) throw new ForbiddenException('Guardian does not belong to this school');
        const existingLink = await tx.parentStudents.findFirst({
          where: { parentId: parentUserId, studentId: student.id, schoolId },
        });
        if (existingLink) throw new ConflictException('Guardian is already linked to this student');
        await tx.parentStudents.create({
          data: {
            parentId: parentUserId,
            studentId: student.id,
            schoolId,
            relationship: guardian.relationship,
            isPrimary: guardian.isPrimary ?? false,
          } as any,
        });
      }

      return { student, enrollment, idempotent: false };
    });
  }

  async updateStatus(schoolId: string, studentId: string, status: StudentAdmissionStatus) {
    const student = await this.prisma.students.findFirst({
      where: { id: studentId, schoolId, isDeleted: false },
    });
    if (!student) throw new NotFoundException('Student not found');
    const current = student.admissionStatus as StudentAdmissionStatus;
    if (current === status) return student;
    if (!transitions[current]?.includes(status))
      throw new ConflictException(`Cannot change admission status from ${current} to ${status}`);
    return this.prisma.students.update({
      where: { id: studentId },
      data: { admissionStatus: status },
    });
  }
}
