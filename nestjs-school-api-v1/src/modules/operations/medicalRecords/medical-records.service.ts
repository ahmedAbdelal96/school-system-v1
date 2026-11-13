import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../logger/logger.service';
import { CreateMedicalRecordDto, UpdateMedicalRecordDto, QueryMedicalRecordsDto } from './dto';
import {
  MedicalRecordEntity,
  PaginatedMedicalRecordsResponse,
  MedicalStatsEntity,
  StudentMedicalSummaryEntity,
} from './entities';

@Injectable()
export class MedicalRecordsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {}

  // ===============================
  // MEDICAL RECORDS MANAGEMENT
  // ===============================

  /**
   * @desc Create a new medical record
   * @param createDto - The data for creating the medical record
   * @param schoolId - The ID of the school
   * @returns The created medical record
   */
  async createMedicalRecord(
    createDto: CreateMedicalRecordDto,
    schoolId: string,
  ): Promise<MedicalRecordEntity> {
    this.logger.log(
      `Creating medical record for student: ${createDto.studentId}`,
      'MedicalRecordsService.createMedicalRecord',
    );

    try {
      const student = await this.resolveStudentInSchool(createDto.studentId, schoolId);

      const medicalRecord = await this.prisma.medicalRecords.create({
        data: {
          studentId: student.id,
          schoolId,
          diagnosis: createDto.diagnosis,
          treatment: createDto.treatment,
          doctorName: createDto.doctorName,
          doctorNameAr: createDto.doctorNameAr,
          date: createDto.date ? new Date(createDto.date) : new Date(),
        },
      });

      this.logger.log(
        `Medical record created successfully: ${medicalRecord.id}`,
        'MedicalRecordsService.createMedicalRecord',
      );

      return this.mapMedicalRecordToEntity(medicalRecord);
    } catch (error) {
      this.logger.error(
        `Failed to create medical record: ${error.message}`,
        error.stack,
        'MedicalRecordsService.createMedicalRecord',
      );
      throw error;
    }
  }

  /**
   * @desc Update a medical record
   * @param recordId - The ID of the medical record
   * @param updateDto - The data for updating the medical record
   * @param schoolId - The ID of the school
   * @returns The updated medical record
   */
  async updateMedicalRecord(
    recordId: string,
    updateDto: UpdateMedicalRecordDto,
    schoolId: string,
  ): Promise<MedicalRecordEntity> {
    this.logger.log(
      `Updating medical record: ${recordId}`,
      'MedicalRecordsService.updateMedicalRecord',
    );

    try {
      // Check if the medical record exists
      const existingRecord = await this.prisma.medicalRecords.findFirst({
        where: { id: recordId, schoolId },
      });

      if (!existingRecord) {
        throw new NotFoundException('Medical record not found');
      }

      const medicalRecord = await this.prisma.medicalRecords.update({
        where: { id: recordId },
        data: {
          ...(updateDto.diagnosis && { diagnosis: updateDto.diagnosis }),
          ...(updateDto.treatment !== undefined && { treatment: updateDto.treatment }),
          ...(updateDto.doctorName !== undefined && { doctorName: updateDto.doctorName }),
          ...(updateDto.doctorNameAr !== undefined && { doctorNameAr: updateDto.doctorNameAr }),
          ...(updateDto.date && { date: new Date(updateDto.date) }),
        },
      });

      this.logger.log(
        `Medical record updated successfully: ${recordId}`,
        'MedicalRecordsService.updateMedicalRecord',
      );

      return this.mapMedicalRecordToEntity(medicalRecord);
    } catch (error) {
      this.logger.error(
        `Failed to update medical record: ${error.message}`,
        error.stack,
        'MedicalRecordsService.updateMedicalRecord',
      );
      throw error;
    }
  }

  /**
   * @desc Delete a medical record
   * @param recordId - The ID of the medical record
   * @param schoolId - The ID of the school
   * @returns The deleted medical record
   */
  async deleteMedicalRecord(recordId: string, schoolId: string): Promise<void> {
    this.logger.log(
      `Deleting medical record: ${recordId}`,
      'MedicalRecordsService.deleteMedicalRecord',
    );

    try {
      const record = await this.prisma.medicalRecords.findFirst({
        where: { id: recordId, schoolId },
      });

      if (!record) {
        throw new NotFoundException('Medical record not found');
      }

      await this.prisma.medicalRecords.delete({
        where: { id: recordId },
      });

      this.logger.log(
        `Medical record deleted successfully: ${recordId}`,
        'MedicalRecordsService.deleteMedicalRecord',
      );
    } catch (error) {
      this.logger.error(
        `Failed to delete medical record: ${error.message}`,
        error.stack,
        'MedicalRecordsService.deleteMedicalRecord',
      );
      throw error;
    }
  }

  /**
   * @desc Get all medical records with filtering and pagination
   * @param query - The query parameters
   * @param schoolId - The ID of the school
   * @returns The medical records
   */
  async findMedicalRecords(
    query: QueryMedicalRecordsDto,
    schoolId: string,
  ): Promise<PaginatedMedicalRecordsResponse> {
    const {
      page = 1,
      limit = 10,
      sortBy = 'date',
      sortOrder = 'desc',
      studentId,
      search,
      doctorName,
      startDate,
      endDate,
      includeStudent,
    } = query;

    const skip = (page - 1) * limit;

    const where: any = { schoolId };

    if (studentId) {
      where.studentId = studentId;
    }

    if (search) {
      const normalizedSearch = search.trim();

      where.OR = [
        { diagnosis: { contains: normalizedSearch, mode: 'insensitive' } },
        { treatment: { contains: normalizedSearch, mode: 'insensitive' } },
        { doctorName: { contains: normalizedSearch, mode: 'insensitive' } },
        { doctorNameAr: { contains: normalizedSearch, mode: 'insensitive' } },
        {
          students: {
            is: {
              users: {
                is: {
                  OR: [
                    { fullName: { contains: normalizedSearch, mode: 'insensitive' } },
                    { nameAr: { contains: normalizedSearch, mode: 'insensitive' } },
                  ],
                },
              },
            },
          },
        },
      ];
    }

    if (doctorName) {
      const existingAnd = Array.isArray(where.AND) ? where.AND : where.AND ? [where.AND] : [];
      where.AND = [
        ...existingAnd,
        {
          OR: [
            { doctorName: { contains: doctorName, mode: 'insensitive' } },
            { doctorNameAr: { contains: doctorName, mode: 'insensitive' } },
          ],
        },
      ];
    }

    if (startDate || endDate) {
      where.date = {};
      if (startDate) {
        where.date.gte = new Date(startDate);
      }
      if (endDate) {
        where.date.lte = new Date(endDate);
      }
    }

    const totalItems = await this.prisma.medicalRecords.count({ where });

    const include: any = {};

    if (includeStudent) {
      include.students = {
        include: {
          users: {
            select: {
              fullName: true,
              nameAr: true,
              avatar: true,
            },
          },
          gradeLevels: {
            select: {
              name: true,
              nameAr: true,
            },
          },
          classes: {
            select: {
              name: true,
              nameAr: true,
            },
          },
        },
      };
    }

    const orderByMap = {
      date: { date: sortOrder },
      createdAt: { createdAt: sortOrder },
      diagnosis: { diagnosis: sortOrder },
      doctorName: { doctorName: sortOrder },
    } as const;

    const records = await this.prisma.medicalRecords.findMany({
      where,
      skip,
      take: limit,
      orderBy: orderByMap[sortBy] ?? orderByMap.date,
      include,
    });

    const totalPages = Math.ceil(totalItems / limit);

    return {
      data: records.map((record) => this.mapMedicalRecordToEntity(record)),
      page,
      limit,
      totalPages,
      totalItems,
    };
  }

  /**
   * @desc Get a specific medical record
   * @param recordId - The ID of the medical record
   * @param schoolId - The ID of the school
   * @param includeDetails - Whether to include student details
   * @returns The medical record
   */
  async findMedicalRecordById(
    recordId: string,
    schoolId: string,
    includeDetails = false,
  ): Promise<MedicalRecordEntity> {
    const include: any = {};

    if (includeDetails) {
      include.students = {
        include: {
          users: {
            select: {
              fullName: true,
              nameAr: true,
              avatar: true,
            },
          },
          gradeLevels: {
            select: {
              name: true,
              nameAr: true,
            },
          },
          classes: {
            select: {
              name: true,
              nameAr: true,
            },
          },
        },
      };
    }

    const record = await this.prisma.medicalRecords.findFirst({
      where: { id: recordId, schoolId },
      include,
    });

    if (!record) {
      throw new NotFoundException('Medical record not found');
    }

    return this.mapMedicalRecordToEntity(record);
  }

  /**
   * @desc Get all medical records for a specific student
   * @param studentId - The ID of the student
   * @param schoolId - The ID of the school
   * @returns The medical records
   */
  async getStudentMedicalRecords(
    studentId: string,
    schoolId: string,
  ): Promise<MedicalRecordEntity[]> {
    const student = await this.resolveStudentInSchool(studentId, schoolId);

    const records = await this.prisma.medicalRecords.findMany({
      where: {
        studentId: student.id,
        schoolId,
      },
      orderBy: { date: 'desc' },
    });

    return records.map((record) => this.mapMedicalRecordToEntity(record));
  }

  /**
   * @desc Get a medical summary for a specific student
   * @param studentId - The ID of the student
   * @param schoolId - The ID of the school
   * @returns The medical summary
   */
  async getStudentMedicalSummary(
    studentId: string,
    schoolId: string,
  ): Promise<StudentMedicalSummaryEntity> {
    const student = await this.resolveStudentInSchool(studentId, schoolId, true);

    // Get all medical records for the student
    const records = await this.prisma.medicalRecords.findMany({
      where: {
        studentId: student.id,
        schoolId,
      },
      orderBy: { date: 'desc' },
    });

    // Get chronic conditions (from repeated diagnoses)
    const diagnosisCount = records.reduce(
      (acc, record) => {
        acc[record.diagnosis] = (acc[record.diagnosis] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>,
    );

    const chronicConditions = Object.entries(diagnosisCount)
      .filter(([_, count]) => count >= 3) // Filter out diagnoses that appear less than 3 times
      .map(([diagnosis]) => diagnosis); // Map the diagnoses to an array of diagnosis names

    // Get continuous medications (from treatments)
    const medications = records
      .filter((record) => record.treatment)
      .map((record) => record.treatment!)
      .filter(
        (treatment) =>
          treatment.toLowerCase().includes('daily') ||
          treatment.toLowerCase().includes('weekly') ||
          treatment.toLowerCase().includes('monthly'),
      )
      .slice(0, 5); // Get the latest 5 medications

    const lastVisitDate = records.length > 0 ? records[0].date : null;

    return {
      studentId: student.id,
      studentName: student.users?.fullName || 'Unknown',
      totalRecords: records.length,
      lastVisitDate: lastVisitDate || undefined,
      chronicConditions,
      currentMedications: medications,
      emergencyInfo: {
        // Additional fields can be added for emergency information in the future
      },
    };
  }

  /**
   * @desc Get medical statistics
   * @param schoolId - The ID of the school
   * @returns The medical statistics
   */
  async getMedicalStats(schoolId: string): Promise<MedicalStatsEntity> {
    const [totalRecords, studentsWithRecords, recordsThisMonth, commonDiagnosesResult] =
      await Promise.all([
        // Total records
        this.prisma.medicalRecords.count({ where: { schoolId } }),

        // Number of students with records
        this.prisma.medicalRecords
          .findMany({
            where: { schoolId },
            select: { studentId: true },
            distinct: ['studentId'],
          })
          .then((records) => records.length),

        // Records this month
        this.prisma.medicalRecords.count({
          where: {
            schoolId,
            date: {
              gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
            },
          },
        }),

        // Most common diagnoses
        this.prisma.medicalRecords.groupBy({
          by: ['diagnosis'],
          where: { schoolId },
          _count: { diagnosis: true },
          orderBy: { _count: { diagnosis: 'desc' } },
          take: 10,
        }),
      ]);

    const commonDiagnoses = commonDiagnosesResult.map((item) => ({
      diagnosis: item.diagnosis,
      count: item._count.diagnosis,
    }));

    return {
      totalRecords,
      studentsWithRecords,
      recordsThisMonth,
      commonDiagnoses,
      emergencyCases: 0, // Additional logic can be added for emergency cases in the future
    };
  }

  /**
   * Validate that a parent can access a child medical record context.
   * Returns canonical `Students.id` to guarantee consistent downstream queries.
   */
  async assertParentCanAccessChild(
    parentUserId: string,
    childId: string,
    schoolId: string,
  ): Promise<string> {
    if (!parentUserId || !childId || !schoolId) {
      throw new BadRequestException('Parent, child, and school identifiers are required');
    }

    const student = await this.resolveStudentInSchool(childId, schoolId);

    const link = await this.prisma.parentStudents.findFirst({
      where: {
        parentId: parentUserId,
        studentId: student.id,
        schoolId,
      },
      select: { id: true },
    });

    if (!link) {
      throw new ForbiddenException('You do not have access to this child medical data');
    }

    return student.id;
  }

  // ===============================
  // MAPPING METHODS
  // ===============================

  private mapMedicalRecordToEntity(record: any): MedicalRecordEntity {
    return {
      id: record.id,
      studentId: record.studentId,
      schoolId: record.schoolId,
      diagnosis: record.diagnosis,
      treatment: record.treatment,
      doctorName: record.doctorName,
      doctorNameAr: record.doctorNameAr,
      date: record.date,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      student: record.students
        ? {
            id: record.students.id,
            fullName: record.students.users?.fullName,
            nameAr: record.students.users?.nameAr,
            avatar: record.students.users?.avatar,
            gradeLevel: record.students.gradeLevels
              ? {
                  name: record.students.gradeLevels.name,
                  nameAr: record.students.gradeLevels.nameAr,
                }
              : undefined,
            class: record.students.classes
              ? {
                  name: record.students.classes.name,
                  nameAr: record.students.classes.nameAr,
                }
              : undefined,
          }
        : undefined,
    };
  }

  /**
   * Resolves student identifier that can be provided as either:
   * - `Students.id` (profile ID), or
   * - `Students.userId` (linked auth user ID)
   */
  private async resolveStudentInSchool(
    studentIdentifier: string,
    schoolId: string,
    includeUser = false,
  ): Promise<any> {
    const include = includeUser
      ? {
          users: {
            select: {
              fullName: true,
              nameAr: true,
            },
          },
        }
      : undefined;

    const student = await this.prisma.students.findFirst({
      where: {
        schoolId,
        isDeleted: false,
        OR: [{ id: studentIdentifier }, { userId: studentIdentifier }],
      },
      include,
    });

    if (!student) {
      throw new NotFoundException('Student not found');
    }

    return student;
  }
}
