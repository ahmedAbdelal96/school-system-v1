import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../logger/logger.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { AuditAction, AuditEntity } from '../audit-logs/dto';
import { CreateRateLimitDto, UpdateRateLimitDto, QueryRateLimitsDto } from './dto';
import { CountersService } from '../counters/counters.service';
import {
  RateLimitEntity,
  RateLimitStatusEntity,
  PaginatedRateLimitsResponse,
  RateLimitStatsEntity,
  RateLimitType,
} from './entities/rate-limit.entity';

/**
 * Rate Limits Service
 * Manages rate limiting policies and enforcement
 */
@Injectable()
export class RateLimitsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
    private readonly auditLogsService: AuditLogsService,
    private readonly countersService: CountersService,
  ) {}

  /**
   * Create a new rate limit policy
   * @param dto - The data for creating the rate limit
   * @returns The created rate limit
   */
  async create(dto: CreateRateLimitDto): Promise<RateLimitEntity> {
    try {
      // Check if rate limit with same key already exists
      const existing = await this.prisma.rateLimits.findUnique({
        where: { key: dto.key },
      });

      if (existing) {
        throw new ConflictException('Rate limit with this key already exists');
      }

      // Validate window format
      this.validateWindowFormat(dto.window);

      const rateLimit = await this.prisma.$transaction(async (tx) => {
        const created = await tx.rateLimits.create({
          data: {
            type: dto.type,
            key: dto.key,
            limit: dto.limit,
            window: dto.window,
            description: dto.description,
            schoolId: dto.schoolId,
            current: 0,
            resetAt: this.calculateResetTime(dto.window),
            isActive: true,
          },
        });

        if (created.schoolId) {
          await this.countersService.incrementCounters(
            created.schoolId,
            'rate-limits',
            { total: 1, active: 1 },
            'list',
            tx as any,
          );
        }

        return created;
      });

      this.logger.log(`Rate limit policy created: ${rateLimit.key}`, 'RateLimitsService');

      // Audit log for sensitive operation
      await this.auditLogsService.createAuditLog({
        action: AuditAction.RATE_LIMIT_POLICY_CREATED,
        entity: AuditEntity.RATE_LIMIT,
        entityId: rateLimit.id,
        userId: 'system', // System operation
        schoolId: rateLimit.schoolId || undefined,
        newValues: {
          key: rateLimit.key,
          type: rateLimit.type,
          limit: rateLimit.limit,
          window: rateLimit.window,
        },
        metadata: {
          description: 'Rate limit policy created',
        },
      });

      return this.mapToEntity(rateLimit);
    } catch (error) {
      this.logger.error(
        `Failed to create rate limit policy: ${error.message}`,
        error.stack,
        'RateLimitsService',
      );
      throw error;
    }
  }

  /**
   * Get all rate limits with pagination and filtering
   * @param query - The query parameters
   * @returns Paginated list of rate limits
   */
  async findAll(query: QueryRateLimitsDto): Promise<PaginatedRateLimitsResponse> {
    try {
      const {
        page = 1,
        limit = 10,
        search,
        sortBy,
        sortOrder,
        type,
        key,
        schoolId,
        isActive,
      } = query;
      const skip = (page - 1) * limit;

      // Build where clause
      const where: any = {
        isDeleted: false,
      };

      if (type) {
        where.type = type;
      }

      if (key) {
        where.key = { contains: key, mode: 'insensitive' };
      }

      if (schoolId) {
        where.schoolId = schoolId;
      }

      if (isActive !== undefined) {
        where.isActive = isActive;
      }

      if (search) {
        where.OR = [
          { key: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
        ];
      }

      // Build orderBy clause
      const orderBy: any = {};
      if (sortBy) {
        orderBy[sortBy] = sortOrder || 'desc';
      } else {
        orderBy.createdAt = 'desc';
      }

      // Execute queries
      const [rateLimits, total] = await Promise.all([
        this.prisma.rateLimits.findMany({
          where,
          skip,
          take: limit,
          orderBy,
        }),
        this.prisma.rateLimits.count({ where }),
      ]);

      const totalPages = Math.ceil(total / limit);

      return {
        data: rateLimits.map((rl) => this.mapToEntity(rl)),
        meta: {
          total,
          page,
          limit,
          totalPages,
          hasNextPage: page < totalPages,
          hasPreviousPage: page > 1,
        },
      };
    } catch (error) {
      this.logger.error(
        `Failed to fetch rate limits: ${error.message}`,
        error.stack,
        'RateLimitsService',
      );
      throw error;
    }
  }

  /**
   * Get a rate limit by ID
   * @param id - The rate limit ID
   * @returns The rate limit
   */
  async findOne(id: string): Promise<RateLimitEntity> {
    try {
      const rateLimit = await this.prisma.rateLimits.findUnique({
        where: { id, isDeleted: false },
      });

      if (!rateLimit) {
        throw new NotFoundException('Rate limit not found');
      }

      return this.mapToEntity(rateLimit);
    } catch (error) {
      this.logger.error(
        `Failed to fetch rate limit ${id}: ${error.message}`,
        error.stack,
        'RateLimitsService',
      );
      throw error;
    }
  }

  /**
   * Update a rate limit
   * @param id - The rate limit ID
   * @param dto - The update data
   * @returns The updated rate limit
   */
  async update(id: string, dto: UpdateRateLimitDto): Promise<RateLimitEntity> {
    try {
      const existing = await this.prisma.rateLimits.findUnique({
        where: { id, isDeleted: false },
      });

      if (!existing) {
        throw new NotFoundException('Rate limit not found');
      }

      // Validate window format if provided
      if (dto.window) {
        this.validateWindowFormat(dto.window);
      }

      // Check for key conflict if key is being updated
      if (dto.key && dto.key !== existing.key) {
        const conflict = await this.prisma.rateLimits.findUnique({
          where: { key: dto.key },
        });

        if (conflict) {
          throw new ConflictException('Rate limit with this key already exists');
        }
      }

      const rateLimit = await this.prisma.$transaction(async (tx) => {
        const updated = await tx.rateLimits.update({
          where: { id },
          data: {
            ...(dto.type && { type: dto.type }),
            ...(dto.key && { key: dto.key }),
            ...(dto.limit && { limit: dto.limit }),
            ...(dto.window && {
              window: dto.window,
              resetAt: this.calculateResetTime(dto.window),
              current: 0, // Reset counter when window changes
            }),
            ...(dto.description !== undefined && { description: dto.description }),
            ...(dto.schoolId !== undefined && { schoolId: dto.schoolId }),
          },
        });

        if (existing.schoolId && dto.schoolId && existing.schoolId !== dto.schoolId) {
          await this.countersService.incrementCounters(
            existing.schoolId,
            'rate-limits',
            { total: -1, [existing.isActive ? 'active' : 'inactive']: -1 },
            'list',
            tx as any,
          );
          await this.countersService.incrementCounters(
            dto.schoolId,
            'rate-limits',
            { total: 1, [updated.isActive ? 'active' : 'inactive']: 1 },
            'list',
            tx as any,
          );
        }

        return updated;
      });

      this.logger.log(`Rate limit policy updated: ${rateLimit.key}`, 'RateLimitsService');

      // Audit log for sensitive operation
      await this.auditLogsService.createAuditLog({
        action: AuditAction.RATE_LIMIT_POLICY_UPDATED,
        entity: AuditEntity.RATE_LIMIT,
        entityId: rateLimit.id,
        userId: 'system', // System operation
        schoolId: rateLimit.schoolId || undefined,
        oldValues: {
          key: existing.key,
          type: existing.type,
          limit: existing.limit,
          window: existing.window,
        },
        newValues: {
          key: rateLimit.key,
          type: rateLimit.type,
          limit: rateLimit.limit,
          window: rateLimit.window,
        },
        metadata: {
          description: 'Rate limit policy updated',
        },
      });

      return this.mapToEntity(rateLimit);
    } catch (error) {
      this.logger.error(
        `Failed to update rate limit ${id}: ${error.message}`,
        error.stack,
        'RateLimitsService',
      );
      throw error;
    }
  }

  /**
   * Delete a rate limit
   * @param id - The rate limit ID
   * @returns Success message
   */
  async remove(id: string): Promise<{ message: string }> {
    try {
      const existing = await this.prisma.rateLimits.findUnique({
        where: { id, isDeleted: false },
      });

      if (!existing) {
        throw new NotFoundException('Rate limit not found');
      }

      await this.prisma.$transaction(async (tx) => {
        await tx.rateLimits.update({
          where: { id },
          data: { isDeleted: true },
        });

        if (existing.schoolId) {
          await this.countersService.incrementCounters(
            existing.schoolId,
            'rate-limits',
            { total: -1, [existing.isActive ? 'active' : 'inactive']: -1 },
            'list',
            tx as any,
          );
        }
      });

      this.logger.log(`Rate limit policy deleted: ${existing.key}`, 'RateLimitsService');

      // Audit log for sensitive operation
      await this.auditLogsService.createAuditLog({
        action: AuditAction.RATE_LIMIT_POLICY_DELETED,
        entity: AuditEntity.RATE_LIMIT,
        entityId: id,
        userId: 'system', // System operation
        schoolId: existing.schoolId || undefined,
        oldValues: {
          key: existing.key,
          type: existing.type,
          limit: existing.limit,
          window: existing.window,
        },
        metadata: {
          description: 'Rate limit policy deleted',
        },
      });

      return { message: 'Rate limit deleted successfully' };
    } catch (error) {
      this.logger.error(
        `Failed to delete rate limit ${id}: ${error.message}`,
        error.stack,
        'RateLimitsService',
      );
      throw error;
    }
  }

  /**
   * Check if a request should be allowed based on rate limit
   * @param key - The rate limit key
   * @param type - The rate limit type
   * @returns Whether the request is allowed
   */
  async checkLimit(key: string, type: RateLimitType): Promise<boolean> {
    try {
      let rateLimit = await this.prisma.rateLimits.findUnique({
        where: { key, isDeleted: false },
      });

      // Auto-upgrade low limits (Dev fix)
      if (rateLimit && rateLimit.limit < 1000) {
        rateLimit = await this.prisma.rateLimits.update({
          where: { id: rateLimit.id },
          data: { limit: 5000, current: 0 },
        });
      }

      // If no rate limit exists for this key, create one with default settings
      if (!rateLimit) {
        rateLimit = await this.createDefaultRateLimit(key, type);
      }

      // Check if window has expired
      const now = new Date();
      if (now > rateLimit.resetAt) {
        // Reset the counter
        rateLimit = await this.prisma.rateLimits.update({
          where: { id: rateLimit.id },
          data: {
            current: 1,
            resetAt: this.calculateResetTime(rateLimit.window),
          },
        });
        return true;
      }

      // Check if limit exceeded
      if (rateLimit.current >= rateLimit.limit) {
        // Log violation
        this.logger.warn(
          `Rate limit exceeded for ${key}: ${rateLimit.current}/${rateLimit.limit}`,
          'RateLimitsService',
        );
        return false;
      }

      // Increment counter
      await this.prisma.rateLimits.update({
        where: { id: rateLimit.id },
        data: { current: { increment: 1 } },
      });

      return true;
    } catch (error) {
      this.logger.error(
        `Failed to check rate limit for ${key}: ${error.message}`,
        error.stack,
        'RateLimitsService',
      );
      // Allow request on error to avoid blocking legitimate traffic
      return true;
    }
  }

  /**
   * Get status of a rate limit
   * @param key - The rate limit key
   * @returns The rate limit status
   */
  async getStatus(key: string): Promise<RateLimitStatusEntity | null> {
    try {
      const rateLimit = await this.prisma.rateLimits.findUnique({
        where: { key, isDeleted: false },
      });

      if (!rateLimit) {
        return null;
      }

      const now = new Date();
      const isExceeded = rateLimit.current >= rateLimit.limit && now <= rateLimit.resetAt;
      const resetIn = Math.max(0, Math.floor((rateLimit.resetAt.getTime() - now.getTime()) / 1000));

      return {
        id: rateLimit.id,
        key: rateLimit.key,
        current: rateLimit.current,
        limit: rateLimit.limit,
        remaining: Math.max(0, rateLimit.limit - rateLimit.current),
        resetIn,
        resetAt: rateLimit.resetAt,
        isExceeded,
      };
    } catch (error) {
      this.logger.error(
        `Failed to get rate limit status for ${key}: ${error.message}`,
        error.stack,
        'RateLimitsService',
      );
      return null;
    }
  }

  /**
   * Get rate limit statistics
   * @returns Statistics about rate limits
   */
  async getStats(): Promise<RateLimitStatsEntity> {
    try {
      const [totalActive, byTypeResult, exceededCount, topHitLimits] = await Promise.all([
        this.prisma.rateLimits.count({
          where: { isActive: true, isDeleted: false },
        }),
        this.prisma.rateLimits.groupBy({
          by: ['type'],
          where: { isDeleted: false },
          _count: true,
        }),
        this.prisma.rateLimits.count({
          where: {
            isDeleted: false,
            current: { gte: this.prisma.rateLimits.fields.limit },
            updatedAt: { gte: new Date(Date.now() - 60 * 60 * 1000) }, // Last hour
          },
        }),
        this.prisma.rateLimits
          .findMany({
            where: { isDeleted: false },
            orderBy: { current: 'desc' },
            take: 5,
            select: {
              key: true,
              type: true,
              current: true,
              limit: true,
            },
          })
          .then((results) =>
            results.map((item) => ({
              key: item.key,
              type: item.type as RateLimitType,
              current: item.current,
              limit: item.limit,
            })),
          ),
      ]);

      const byType = {
        [RateLimitType.USER]: 0,
        [RateLimitType.IP]: 0,
        [RateLimitType.ENDPOINT]: 0,
        [RateLimitType.SCHOOL]: 0,
      };

      byTypeResult.forEach((item) => {
        byType[item.type] = item._count;
      });

      return {
        totalActive,
        byType,
        exceededLastHour: exceededCount,
        topHitLimits,
      };
    } catch (error) {
      this.logger.error(
        `Failed to get rate limit statistics: ${error.message}`,
        error.stack,
        'RateLimitsService',
      );
      throw error;
    }
  }

  /**
   * Create default rate limit for a key
   * @param key - The rate limit key
   * @param type - The rate limit type
   * @returns The created rate limit
   */
  private async createDefaultRateLimit(key: string, type: RateLimitType) {
    const defaults = {
      [RateLimitType.USER]: { limit: 5000, window: '1h' },
      [RateLimitType.IP]: { limit: 5000, window: '1h' },
      [RateLimitType.ENDPOINT]: { limit: 1000, window: '1m' },
      [RateLimitType.SCHOOL]: { limit: 10000, window: '1h' },
    };

    const defaultConfig = defaults[type];

    return this.prisma.rateLimits.create({
      data: {
        type,
        key,
        limit: defaultConfig.limit,
        window: defaultConfig.window,
        current: 1,
        resetAt: this.calculateResetTime(defaultConfig.window),
        isActive: true,
        description: `Auto-created ${type.toLowerCase()} rate limit`,
      },
    });
  }

  /**
   * Validate window format (e.g., "1m", "2h", "30s")
   * @param window - The window string
   */
  private validateWindowFormat(window: string): void {
    const regex = /^\d+[smhd]$/;
    if (!regex.test(window)) {
      throw new BadRequestException(
        'Invalid window format. Use format like "1m", "2h", "30s", "1d"',
      );
    }
  }

  /**
   * Calculate reset time based on window
   * @param window - The window string
   * @returns The reset timestamp
   */
  private calculateResetTime(window: string): Date {
    const match = window.match(/^(\d+)([smhd])$/);
    if (!match) {
      throw new BadRequestException('Invalid window format');
    }

    const value = parseInt(match[1]);
    const unit = match[2];

    const now = new Date();
    switch (unit) {
      case 's':
        now.setSeconds(now.getSeconds() + value);
        break;
      case 'm':
        now.setMinutes(now.getMinutes() + value);
        break;
      case 'h':
        now.setHours(now.getHours() + value);
        break;
      case 'd':
        now.setDate(now.getDate() + value);
        break;
    }

    return now;
  }

  /**
   * Map Prisma rate limit to entity
   * @param rateLimit - The Prisma rate limit
   * @returns The entity
   */
  private mapToEntity(rateLimit: any): RateLimitEntity {
    return {
      id: rateLimit.id,
      type: rateLimit.type,
      key: rateLimit.key,
      limit: rateLimit.limit,
      window: rateLimit.window,
      current: rateLimit.current,
      resetAt: rateLimit.resetAt,
      description: rateLimit.description,
      schoolId: rateLimit.schoolId,
      isActive: rateLimit.isActive,
      createdAt: rateLimit.createdAt,
      updatedAt: rateLimit.updatedAt,
    };
  }
}
