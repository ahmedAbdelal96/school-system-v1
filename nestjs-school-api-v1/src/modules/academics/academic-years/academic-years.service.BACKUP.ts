import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../logger/logger.service';
import { CreateAcademicYearDto, UpdateAcademicYearDto, QueryAcademicYearsDto } from './dto';
import { AcademicYearEntity } from './entities/academic-year.entity';

/**
 *@desc Academic Years Service
 *@usedIn AcademicYearsModule
 */
@Injectable()
export class AcademicYearsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(AcademicYearsService.name);
  }

  /**
   *@desc Create a new academic year
   */
  async create(createDto: CreateAcademicYearDto): Promise<AcademicYearEntity> {
    this.logger.log(`Creating academic year: ${createDto.name}`);

    // Check if the school exists
    const school = await this.prisma.schools.findUnique({
      where: { id: createDto.schoolId },
    });

    if (!school) {
      throw new NotFoundException(`School with ID ${createDto.schoolId} not found`);
    }

    // Check if the academic year overlaps with an existing year
    const overlappingYear = await this.prisma.academicYears.findFirst({
      where: {
        schoolId: createDto.schoolId,
        OR: [
          {
            AND: [
              { startDate: { lte: new Date(createDto.startDate) } },
              { endDate: { gte: new Date(createDto.startDate) } },
            ],
          },
          {
            AND: [
              { startDate: { lte: new Date(createDto.endDate) } },
              { endDate: { gte: new Date(createDto.endDate) } },
            ],
          },
        ],
      },
    });

    if (overlappingYear) {
      throw new ConflictException(
        `Academic year overlaps with existing year: ${overlappingYear.name}`,
      );
    }

    const academicYear = await this.prisma.academicYears.create({
      data: {
        name: createDto.name,
        nameAr: createDto.nameAr,
        startDate: new Date(createDto.startDate),
        endDate: new Date(createDto.endDate),
        schoolId: createDto.schoolId,
      },
      include: {
        schools: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    this.logger.log(`Academic year created: ${academicYear.id}`);

    return new AcademicYearEntity({
      ...academicYear,
      schoolName: academicYear.schools?.name,
    });
  }

  /**
   *@desc Get a list of academic years
   */
  async findAll(query: QueryAcademicYearsDto) {
    const { page, limit, search, schoolId, sortBy, sortOrder } = query;

    this.logger.log(`Fetching academic years - Page: ${page}, Limit: ${limit}`);

    const where: any = {};

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { nameAr: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (schoolId) {
      where.schoolId = schoolId;
    }

    const total = await this.prisma.academicYears.count({ where });

    const academicYears = await this.prisma.academicYears.findMany({
      where,
      include: {
        schools: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: {
        [sortBy || 'startDate']: sortOrder || 'desc',
      },
      skip: (page! - 1) * limit!,
      take: limit,
    });

    const totalPages = Math.ceil(total / limit!);

    this.logger.log(`Found ${academicYears.length} academic years out of ${total} total`);

    return {
      data: academicYears.map(
        (year) =>
          new AcademicYearEntity({
            ...year,
            schoolName: year.schools?.name,
          }),
      ),
      meta: {
        total,
        page: page!,
        limit: limit!,
        totalPages,
        hasNextPage: page! < totalPages,
        hasPreviousPage: page! > 1,
      },
    };
  }

  /**
   *@desc Get a single academic year
   */
  async findOne(id: string, user?: any): Promise<AcademicYearEntity> {
    this.logger.log(`Fetching academic year with ID: ${id}`);

    const academicYear = await this.prisma.academicYears.findUnique({
      where: { id },
      include: {
        schools: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!academicYear) {
      throw new NotFoundException(`Academic year with ID ${id} not found`);
    }

    // Check school access for non-admin users (admins already passed the guard)
    if (user && user.schoolId !== academicYear.schoolId) {
      throw new ForbiddenException('You do not have access to this academic year');
    }

    return new AcademicYearEntity({
      ...academicYear,
      schoolName: academicYear.schools?.name,
    });
  }

  /**
   *@desc Update an academic year
   */
  async update(id: string, updateDto: UpdateAcademicYearDto): Promise<AcademicYearEntity> {
    this.logger.log(`Updating academic year with ID: ${id}`);

    const existingYear = await this.prisma.academicYears.findUnique({
      where: { id },
    });

    if (!existingYear) {
      throw new NotFoundException(`Academic year with ID ${id} not found`);
    }

    // Check if the school has changed
    if (updateDto.schoolId && updateDto.schoolId !== existingYear.schoolId) {
      const school = await this.prisma.schools.findUnique({
        where: { id: updateDto.schoolId },
      });

      if (!school) {
        throw new NotFoundException(`School with ID ${updateDto.schoolId} not found`);
      }
    }

    const updateData: any = {};

    if (updateDto.name) updateData.name = updateDto.name;
    if (updateDto.nameAr !== undefined) updateData.nameAr = updateDto.nameAr;
    if (updateDto.startDate) updateData.startDate = new Date(updateDto.startDate);
    if (updateDto.endDate) updateData.endDate = new Date(updateDto.endDate);
    if (updateDto.schoolId) updateData.schoolId = updateDto.schoolId;

    const updatedYear = await this.prisma.academicYears.update({
      where: { id },
      data: updateData,
      include: {
        schools: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    this.logger.log(`Academic year updated: ${updatedYear.id}`);

    return new AcademicYearEntity({
      ...updatedYear,
      schoolName: updatedYear.schools?.name,
    });
  }

  /**
   *@desc Delete an academic year
   */
  async remove(id: string): Promise<{ message: string }> {
    this.logger.log(`Deleting academic year with ID: ${id}`);

    const academicYear = await this.prisma.academicYears.findUnique({
      where: { id },
    });

    if (!academicYear) {
      throw new NotFoundException(`Academic year with ID ${id} not found`);
    }

    await this.prisma.academicYears.delete({
      where: { id },
    });

    this.logger.log(`Academic year deleted: ${id}`);

    return { message: 'Academic year deleted successfully' };
  }

  /**
   *@desc Get the current academic year for a school
   */
  async getCurrentYear(schoolId: string): Promise<AcademicYearEntity | null> {
    this.logger.log(`Fetching current academic year for school: ${schoolId}`);

    const now = new Date();

    const currentYear = await this.prisma.academicYears.findFirst({
      where: {
        schoolId,
        startDate: { lte: now },
        endDate: { gte: now },
      },
      include: {
        schools: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!currentYear) {
      return null;
    }

    return new AcademicYearEntity({
      ...currentYear,
      schoolName: currentYear.schools?.name,
    });
  }
}
