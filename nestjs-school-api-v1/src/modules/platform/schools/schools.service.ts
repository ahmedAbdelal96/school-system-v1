import { Injectable, NotFoundException, ConflictException, Optional } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../logger/logger.service';
import { CreateSchoolDto, UpdateSchoolDto, QuerySchoolsDto } from './dto';
import {
  ReplaceSchoolEmailDomainsDto,
  UpdateEmailDomainPolicyDto,
} from './dto/email-domain-policy.dto';
import { SchoolEntity } from './entities/school.entity';
import { EmailDomainPolicy, Prisma, SchoolStatus } from '@prisma/client';
import { CountersService } from '../counters/counters.service';
import { UploadsService } from '../../operations/uploads/uploads.service';
import {
  assertSchoolCurrencyChangeAllowed,
  assertSupportedCurrencyCode,
  isSchoolFinanciallyActivated,
} from '../../../common/finance/school-currency';

/**
 * Schools Service
 * Contains all business logic related to school management
 */
@Injectable()
export class SchoolsService {
  private static readonly MIN_PAGE = 1;
  private static readonly MIN_LIMIT = 1;
  private static readonly MAX_LIMIT = 100;

  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
    private readonly countersService: CountersService,
    @Optional() private readonly uploadsService?: UploadsService,
  ) {
    this.logger.setContext('SchoolsService');
  }

  /**
   * Create a new school
   */
  async create(createSchoolDto: CreateSchoolDto): Promise<SchoolEntity> {
    this.logger.log(`Creating new school: ${createSchoolDto.name}`);
    const schoolCurrency = assertSupportedCurrencyCode(createSchoolDto.currency);

    try {
      // Check if the school name already exists
      const existing = await this.prisma.schools.findFirst({
        where: {
          OR: [{ name: createSchoolDto.name }, { nameAr: createSchoolDto.nameAr }],
        },
      });

      if (existing) {
        throw new ConflictException('School with this name already exists');
      }

      const school = await this.prisma.$transaction(async (tx) => {
        const created = await tx.schools.create({
          data: {
            ...createSchoolDto,
            currency: schoolCurrency,
            status: createSchoolDto.status || SchoolStatus.Active,
          },
        });

        await tx.schoolSettings.upsert({
          where: { schoolId: created.id },
          update: {
            currency: schoolCurrency,
            emailDomainPolicy: EmailDomainPolicy.STRICT_ALLOWED,
            enforceForSchoolUsers: true,
          },
          create: {
            schoolId: created.id,
            currency: schoolCurrency,
            emailDomainPolicy: EmailDomainPolicy.STRICT_ALLOWED,
            enforceForSchoolUsers: true,
          },
        });

        const seededDomain = this.extractDomainFromEmail(createSchoolDto.email);
        if (seededDomain) {
          await tx.schoolEmailDomains.upsert({
            where: {
              schoolId_domain: {
                schoolId: created.id,
                domain: seededDomain,
              },
            },
            update: {
              isPrimary: true,
              isActive: true,
            },
            create: {
              schoolId: created.id,
              domain: seededDomain,
              isPrimary: true,
              isActive: true,
            },
          });
        }

        await this.countersService.incrementCounters(
          created.id,
          'schools',
          { total: 1, [String(created.status).toLowerCase()]: 1 },
          'list',
          tx as any,
        );

        return created;
      });

      this.logger.log(`School created successfully: ${school.id}`);
      return new SchoolEntity(school);
    } catch (error) {
      this.logger.error(
        `Failed to create school: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
      throw error;
    }
  }

  /**
   * Get schools list with Pagination and Filtering
   */
  async findAll(query: QuerySchoolsDto, schoolId?: string) {
    const {
      page = 1,
      limit = 10,
      search,
      status,
      type,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    const safePage = this.normalizePage(page);
    const safeLimit = this.normalizeLimit(limit, 10);
    const skip = (safePage - 1) * safeLimit;

    // Build search conditions
    const where: Prisma.SchoolsWhereInput = {
      isDeleted: false, // Filter out soft-deleted schools
      ...(schoolId ? { id: schoolId } : {}),
    };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { nameAr: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (status) {
      where.status = status;
    }

    if (type) {
      where.type = type as any; // Type is now SchoolType enum
    }

    // Get data
    const [schools, total] = await Promise.all([
      this.prisma.schools.findMany({
        where,
        skip,
        take: safeLimit,
        orderBy: { [sortBy]: sortOrder },
      }),
      this.prisma.schools.count({ where }),
    ]);

    const totalPages = Math.ceil(total / safeLimit);

    this.logger.log(`Retrieved ${schools.length} schools (page ${safePage}/${totalPages})`);

    return {
      data: await Promise.all(schools.map((school) => this.toSafeSchool(school))),
      meta: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages,
        hasNextPage: safePage < totalPages,
        hasPreviousPage: safePage > 1,
      },
    };
  }

  /**
   * Get a single school by ID
   */
  async findOne(id: string): Promise<SchoolEntity> {
    this.logger.log(`Fetching school: ${id}`);

    const school = await this.prisma.schools.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            users: true,
            students: true,
            teachers: true,
            classes: true,
          },
        },
      },
    });

    if (!school) {
      throw new NotFoundException(`School with ID ${id} not found`);
    }

    return this.toSafeSchool({
      ...school,
      currencyLocked: await isSchoolFinanciallyActivated(this.prisma, id),
    });
  }

  private async toSafeSchool(school: any): Promise<SchoolEntity> {
    const logo = this.uploadsService
      ? await this.uploadsService.resolveLegacyPublicUrl(
          school.logo,
          school.id,
          'schools',
          school.id,
        )
      : school.logo;
    return new SchoolEntity({ ...school, logo });
  }

  /**
   * Update a school
   */
  async update(id: string, updateSchoolDto: UpdateSchoolDto): Promise<SchoolEntity> {
    this.logger.log(`Updating school: ${id}`);

    // Check if the school exists
    const currentSchool = await this.prisma.schools.findUnique({
      where: { id },
      select: { id: true, status: true, currency: true },
    });

    if (!currentSchool) {
      throw new NotFoundException(`School with ID ${id} not found`);
    }

    const schoolCurrency = updateSchoolDto.currency
      ? assertSupportedCurrencyCode(updateSchoolDto.currency)
      : undefined;
    const currencyChanged = Boolean(
      schoolCurrency && currentSchool.currency.toUpperCase() !== schoolCurrency,
    );

    // Check if the school name already exists (if it was changed)
    if (updateSchoolDto.name || updateSchoolDto.nameAr) {
      const existing = await this.prisma.schools.findFirst({
        where: {
          AND: [
            { id: { not: id } },
            {
              OR: [
                updateSchoolDto.name ? { name: updateSchoolDto.name } : {},
                updateSchoolDto.nameAr ? { nameAr: updateSchoolDto.nameAr } : {},
              ],
            },
          ],
        },
      });

      if (existing) {
        throw new ConflictException('School with this name already exists');
      }
    }

    try {
      const school = await this.prisma.$transaction(async (tx) => {
        if (currencyChanged) {
          await assertSchoolCurrencyChangeAllowed(tx, id);
        }
        const updated = await tx.schools.update({
          where: { id },
          data: schoolCurrency ? { ...updateSchoolDto, currency: schoolCurrency } : updateSchoolDto,
        });

        if (schoolCurrency) {
          await tx.schoolSettings.upsert({
            where: { schoolId: id },
            update: { currency: schoolCurrency },
            create: { schoolId: id, currency: schoolCurrency },
          });
        }

        if (
          updateSchoolDto.status &&
          String(updateSchoolDto.status).toLowerCase() !==
            String(currentSchool.status).toLowerCase()
        ) {
          await this.countersService.transitionStatus(
            id,
            'schools',
            String(currentSchool.status),
            String(updateSchoolDto.status),
            'list',
            tx as any,
          );
        }

        return updated;
      });

      this.logger.log(`School updated successfully: ${id}`);
      return this.toSafeSchool({
        ...school,
        currencyLocked: await isSchoolFinanciallyActivated(this.prisma, id),
      });
    } catch (error) {
      this.logger.error(
        `Failed to update school: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
      throw error;
    }
  }

  /**
   * Delete a school (Soft Delete)
   */
  async remove(id: string, deletedBy?: string): Promise<{ message: string }> {
    this.logger.log(`Soft deleting school: ${id}`);

    // Check if the school exists
    await this.findOne(id);

    const current = await this.prisma.schools.findUnique({
      where: { id },
      select: { status: true, isDeleted: true },
    });

    // Soft delete: Set isDeleted flag
    await this.prisma.$transaction(async (tx) => {
      await tx.schools.update({
        where: { id },
        data: {
          isDeleted: true,
          deletedAt: new Date(),
          deletedBy: deletedBy || null,
        },
      });

      if (current && !current.isDeleted) {
        await this.countersService.incrementCounters(
          id,
          'schools',
          { total: -1, [String(current.status).toLowerCase()]: -1 },
          'list',
          tx as any,
        );
      }
    });

    this.logger.log(`School soft deleted successfully: ${id}`);
    return { message: 'School deleted successfully' };
  }

  /**
   * Restore a soft-deleted school
   */
  async restore(id: string): Promise<SchoolEntity> {
    this.logger.log(`Restoring school: ${id}`);

    const school = await this.prisma.schools.findUnique({
      where: { id },
    });

    if (!school) {
      throw new NotFoundException(`School with ID ${id} not found`);
    }

    if (!school.isDeleted) {
      throw new ConflictException('School is not deleted');
    }

    const restored = await this.prisma.$transaction(async (tx) => {
      const item = await tx.schools.update({
        where: { id },
        data: {
          isDeleted: false,
          deletedAt: null,
          deletedBy: null,
        },
      });

      await this.countersService.incrementCounters(
        id,
        'schools',
        { total: 1, [String(item.status).toLowerCase()]: 1 },
        'list',
        tx as any,
      );

      return item;
    });

    this.logger.log(`School restored successfully: ${id}`);
    return this.toSafeSchool(restored);
  }

  /**
   * School statistics
   */
  async getStats(id: string) {
    this.logger.log(`Fetching stats for school: ${id}`);

    // Check if the school exists
    await this.findOne(id);

    const [studentsCount, teachersCount, classesCount, usersCount] = await Promise.all([
      this.prisma.students.count({
        where: {
          schoolId: id,
          isDeleted: false, // Exclude soft-deleted
        },
      }),
      this.prisma.teachers.count({
        where: {
          schoolId: id,
          isDeleted: false, // Exclude soft-deleted
        },
      }),
      this.prisma.classes.count({
        where: {
          schoolId: id,
          isDeleted: false, // Exclude soft-deleted
        },
      }),
      this.prisma.users.count({ where: { schoolId: id } }),
    ]);

    return {
      schoolId: id,
      stats: {
        totalStudents: studentsCount,
        totalTeachers: teachersCount,
        totalClasses: classesCount,
        totalUsers: usersCount,
      },
    };
  }

  async getEmailDomainPolicy(id: string) {
    await this.findOne(id);

    const [settings, domains] = await Promise.all([
      this.prisma.schoolSettings.findUnique({
        where: { schoolId: id },
        select: {
          emailDomainPolicy: true,
          enforceForSchoolUsers: true,
        },
      }),
      this.prisma.schoolEmailDomains.findMany({
        where: { schoolId: id, isActive: true },
        orderBy: [{ isPrimary: 'desc' }, { domain: 'asc' }],
        select: {
          domain: true,
          isPrimary: true,
          isActive: true,
        },
      }),
    ]);

    const primaryDomain =
      domains.find((item) => item.isPrimary)?.domain ?? domains[0]?.domain ?? null;

    return {
      schoolId: id,
      emailDomainPolicy: settings?.emailDomainPolicy ?? EmailDomainPolicy.STRICT_ALLOWED,
      enforceForSchoolUsers: settings?.enforceForSchoolUsers ?? true,
      primaryDomain,
      domains: domains.map((item) => ({
        domain: item.domain,
        isPrimary: item.isPrimary,
        isActive: item.isActive,
      })),
    };
  }

  async updateEmailDomainPolicy(id: string, dto: UpdateEmailDomainPolicyDto) {
    const school = await this.findOne(id);

    await this.prisma.schoolSettings.upsert({
      where: { schoolId: id },
      update: {
        emailDomainPolicy: dto.emailDomainPolicy,
        enforceForSchoolUsers: dto.enforceForSchoolUsers ?? true,
      },
      create: {
        schoolId: id,
        currency: school.currency,
        emailDomainPolicy: dto.emailDomainPolicy,
        enforceForSchoolUsers: dto.enforceForSchoolUsers ?? true,
      },
    });

    return this.getEmailDomainPolicy(id);
  }

  async replaceSchoolEmailDomains(id: string, dto: ReplaceSchoolEmailDomainsDto) {
    await this.findOne(id);

    const normalizedRows = dto.domains
      .map((item) => ({
        domain: item.domain.trim().toLowerCase().replace(/^@+/, ''),
        isPrimary: item.isPrimary ?? false,
        isActive: item.isActive ?? true,
      }))
      .filter((item) => item.domain.length > 0);

    const deduped = Array.from(new Map(normalizedRows.map((item) => [item.domain, item])).values());

    const activeDomains = deduped.filter((item) => item.isActive);
    const activePrimaryDomains = deduped.filter((item) => item.isActive && item.isPrimary);
    if (activeDomains.length > 0 && activePrimaryDomains.length !== 1) {
      throw new ConflictException(
        'Exactly one active primary domain is required when active domains exist.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.schoolEmailDomains.deleteMany({ where: { schoolId: id } });
      if (deduped.length > 0) {
        await tx.schoolEmailDomains.createMany({
          data: deduped.map((item) => ({
            schoolId: id,
            domain: item.domain,
            isPrimary: item.isPrimary,
            isActive: item.isActive,
          })),
        });
      }
    });

    return this.getEmailDomainPolicy(id);
  }

  private extractDomainFromEmail(email?: string): string | null {
    if (!email) return null;
    const normalized = email.trim().toLowerCase();
    const atIndex = normalized.lastIndexOf('@');
    if (atIndex <= 0 || atIndex === normalized.length - 1) return null;
    return normalized.slice(atIndex + 1).replace(/^@+/, '');
  }

  private normalizePage(page?: number): number {
    if (!Number.isFinite(page as number)) {
      return SchoolsService.MIN_PAGE;
    }
    return Math.max(Math.floor(page as number), SchoolsService.MIN_PAGE);
  }

  private normalizeLimit(limit: number | undefined, fallback: number): number {
    if (!Number.isFinite(limit as number)) {
      return fallback;
    }
    const normalized = Math.floor(limit as number);
    return Math.min(Math.max(normalized, SchoolsService.MIN_LIMIT), SchoolsService.MAX_LIMIT);
  }
}
