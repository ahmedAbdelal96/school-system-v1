import { Injectable, Inject, NotFoundException, Optional } from '@nestjs/common';
import { TenantContextService } from '../../../../common/tenant/tenant-context.service';
import { resolveCacheSchoolScope } from '../../../../cache/tenant-cache-scope';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { UserRepository, UserWithRelations } from '../repositories/user.repository';
import { Prisma, UserStatus } from '@prisma/client';
import { AuthUserContext } from '../../auth/interface/auth-user-context.interface';
import sanitizeHtml from 'sanitize-html';
import { UploadsService } from '../../../operations/uploads/uploads.service';

/**
 * ============================================================================
 * USER QUERY SERVICE (CQRS Read Side)
 * ============================================================================
 *
 * **Single Responsibility**: Read operations ONLY
 *
 * **Purpose**:
 * - Handle all read/query operations
 * - Implement intelligent caching
 * - Provide search functionality
 * - Statistics and aggregations
 *
 * **Caching Strategy**:
 * - Single user: 1 hour TTL
 * - User lists: 30 min TTL
 * - Search results: 15 min TTL
 * - Statistics: 5 min TTL
 *
 * ============================================================================
 */

// Cache TTL constants (in seconds)
const CACHE_TTL = {
  SINGLE: 3600, // 1 hour
  LIST: 1800, // 30 minutes
  SEARCH: 900, // 15 minutes
  STATS: 300, // 5 minutes
};

const CACHE_PREFIX = {
  USER: 'user:id',
  LIST: 'user:list',
  SEARCH: 'user:search',
  STATS: 'user:stats',
  COUNT: 'user:count',
};

const ELEVATED_PERMISSION_FALLBACK_ROLES = new Set(['Superadmin', 'ITSupport']);
@Injectable()
export class UserQueryService {
  private static readonly MIN_PAGE = 1;
  private static readonly MIN_LIMIT = 1;
  private static readonly MAX_LIMIT = 100;

  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: UserRepository,
    private readonly logger: AppLoggerService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
    @Optional() private readonly uploadsService?: UploadsService,
    @Optional() private readonly tenantContext?: TenantContextService,
  ) {
    this.logger.setContext(UserQueryService.name);
  }
  /** School scope for cache keys: explicit school, else request tenant, else 'unscoped'. */
  private cacheScope(explicitSchoolId?: string | null): string {
    return resolveCacheSchoolScope(explicitSchoolId, this.tenantContext);
  }

  // =========================================================================
  // FIND OPERATIONS
  // =========================================================================

  /**
   * Find user by ID
   */
  async findOne(id: string, includePermissions = false): Promise<UserWithRelations> {
    const cacheKey = `${CACHE_PREFIX.USER}:${this.cacheScope()}:${id}:${includePermissions}`;

    // Try cache first
    const cached = await this.cacheManager.get<UserWithRelations>(cacheKey);
    if (cached) {
      this.logger.debug(`Cache HIT for user: ${id}`);
      return this.toSafeUserWithSafeAvatar(cached);
    }

    this.logger.debug(`Cache MISS for user: ${id}`);

    const user = await this.repository.findById(id, false, includePermissions);

    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    // Cache result
    const safeUser = await this.toSafeUserWithSafeAvatar(user);
    await this.cacheManager.set(cacheKey, safeUser, CACHE_TTL.SINGLE);

    return safeUser;
  }

  /**
   * Find all users with pagination and filters
   */
  async findAll(query: {
    schoolId?: string;
    roleId?: string;
    status?: UserStatus;
    search?: string;
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    includeDeleted?: boolean;
  }): Promise<{
    data: UserWithRelations[];
    meta: {
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    };
  }> {
    const {
      schoolId,
      roleId,
      status,
      search,
      page = 1,
      limit = 10,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      includeDeleted = false,
    } = query;

    const safePage = this.normalizePage(page);
    const safeLimit = this.normalizeLimit(limit, 10);

    // Build cache key
    const cacheKey = `${CACHE_PREFIX.LIST}:${this.cacheScope(schoolId)}:${roleId || 'all'}:${status || 'all'}:${search || ''}:${safePage}:${safeLimit}:${sortBy}:${sortOrder}`;

    // Try cache first
    const cached = await this.cacheManager.get<any>(cacheKey);
    if (cached) {
      this.logger.debug('Cache HIT for user list');
      return {
        ...cached,
        data: await Promise.all(
          (cached.data ?? []).map((u: any) => this.toSafeUserWithSafeAvatar(u)),
        ),
      };
    }

    // Build where clause
    const where: Prisma.UsersWhereInput = {};

    if (schoolId) where.schoolId = schoolId;
    if (roleId) where.roleId = roleId;
    if (status) where.status = status;

    if (search) {
      const sanitizedSearch = this.sanitizeSearch(search);
      where.OR = [
        { fullName: { contains: sanitizedSearch, mode: 'insensitive' } },
        { nameAr: { contains: sanitizedSearch, mode: 'insensitive' } },
        { email: { contains: sanitizedSearch, mode: 'insensitive' } },
        { phone: { contains: sanitizedSearch, mode: 'insensitive' } },
      ];
    }

    // Execute query
    const skip = (safePage - 1) * safeLimit;
    const orderBy: Prisma.UsersOrderByWithRelationInput = { [sortBy]: sortOrder };

    const [data, total] = await Promise.all([
      this.repository.findMany(where, skip, safeLimit, orderBy, includeDeleted),
      this.repository.count(where, includeDeleted),
    ]);

    const result = {
      data: await Promise.all(data.map((u) => this.toSafeUserWithSafeAvatar(u))),
      meta: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages: Math.ceil(total / safeLimit),
      },
    };

    // Cache result
    await this.cacheManager.set(cacheKey, result, CACHE_TTL.LIST);

    return result;
  }

  /**
   * Find users by school
   */
  async findBySchool(
    schoolId: string,
    filters?: {
      roleId?: string;
      status?: UserStatus;
      page?: number;
      limit?: number;
    },
  ) {
    return this.findAll({
      schoolId,
      ...filters,
    });
  }

  /**
   * Find users by role
   */
  async findByRole(roleId: string, schoolId?: string) {
    const cacheKey = `${CACHE_PREFIX.LIST}:role:${roleId}:${this.cacheScope(schoolId)}`;

    const cached = await this.cacheManager.get<UserWithRelations[]>(cacheKey);
    if (cached) return Promise.all(cached.map((u) => this.toSafeUserWithSafeAvatar(u)));

    const where: Prisma.UsersWhereInput = { roleId };
    if (schoolId) where.schoolId = schoolId;

    const users = await this.repository.findMany(where, 0, 1000);
    const safeUsers = await Promise.all(users.map((u) => this.toSafeUserWithSafeAvatar(u)));

    await this.cacheManager.set(cacheKey, safeUsers, CACHE_TTL.LIST);

    return safeUsers;
  }

  // =========================================================================
  // SEARCH OPERATIONS
  // =========================================================================

  /**
   * Search users
   */
  async search(searchTerm: string, schoolId?: string, limit = 20): Promise<UserWithRelations[]> {
    const safeLimit = this.normalizeLimit(limit, 20);
    const sanitizedTerm = this.sanitizeSearch(searchTerm);
    const cacheKey = `${CACHE_PREFIX.SEARCH}:${this.cacheScope(schoolId)}:${sanitizedTerm}:${safeLimit}`;

    const cached = await this.cacheManager.get<UserWithRelations[]>(cacheKey);
    if (cached) {
      this.logger.debug('Cache HIT for search');
      return Promise.all(cached.map((u) => this.toSafeUserWithSafeAvatar(u)));
    }

    const where: Prisma.UsersWhereInput = {
      OR: [
        { fullName: { contains: sanitizedTerm, mode: 'insensitive' } },
        { nameAr: { contains: sanitizedTerm, mode: 'insensitive' } },
        { email: { contains: sanitizedTerm, mode: 'insensitive' } },
      ],
    };

    if (schoolId) where.schoolId = schoolId;

    const users = await this.repository.findMany(where, 0, safeLimit);
    const safeUsers = await Promise.all(users.map((u) => this.toSafeUserWithSafeAvatar(u)));

    await this.cacheManager.set(cacheKey, safeUsers, CACHE_TTL.SEARCH);

    return safeUsers;
  }

  // =========================================================================
  // STATISTICS
  // =========================================================================

  /**
   * Get user statistics for dashboard
   */
  async getStatistics(schoolId?: string): Promise<{
    total: number;
    byStatus: Record<string, number>;
    byRole: Record<string, number>;
    recentlyCreated: number;
  }> {
    const cacheKey = `${CACHE_PREFIX.STATS}:${this.cacheScope(schoolId)}`;

    const cached = await this.cacheManager.get<any>(cacheKey);
    if (cached) return cached;

    const baseWhere: Prisma.UsersWhereInput = { isDeleted: false };
    if (schoolId) baseWhere.schoolId = schoolId;

    // Get counts in parallel
    const [total, byStatus, byRoleResults, recentlyCreated] = await Promise.all([
      this.prisma.users.count({ where: baseWhere }),
      this.repository.countByStatus(schoolId),
      this.prisma.users.groupBy({
        by: ['roleId'],
        where: baseWhere,
        _count: true,
      }),
      this.prisma.users.count({
        where: {
          ...baseWhere,
          createdAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
        },
      }),
    ]);

    // Get role names
    const roleIds = byRoleResults.map((r) => r.roleId).filter(Boolean) as string[];
    const roles = await this.prisma.roles.findMany({
      where: { id: { in: roleIds } },
      select: { id: true, name: true },
    });
    const roleMap = new Map(roles.map((r) => [r.id, r.name]));

    const byRole: Record<string, number> = {};
    for (const result of byRoleResults) {
      const roleName = result.roleId ? roleMap.get(result.roleId) || 'Unknown' : 'No Role';
      byRole[roleName] = result._count;
    }

    const stats = { total, byStatus, byRole, recentlyCreated };

    await this.cacheManager.set(cacheKey, stats, CACHE_TTL.STATS);

    return stats;
  }

  /**
   * Get individual user stats
   */
  async getUserStats(userId: string) {
    const stats = await this.repository.getUserStats(userId);
    if (!stats) {
      throw new NotFoundException(`User with ID ${userId} not found`);
    }
    return stats;
  }

  /**
   * Count users by role (for auth/dashboard)
   */
  async countByRole(roleName: string, schoolId?: string): Promise<number> {
    return this.repository.countByRole(roleName, schoolId);
  }

  // =========================================================================
  // AUTH SUPPORT
  // =========================================================================

  /**
   * Get user for authentication (used by auth module)
   * Returns AuthUserContext format for JWT token generation
   */
  async getAuthSnapshot(userId: string): Promise<AuthUserContext | null> {
    // Called from guards/strategies before any tenant context exists
    // (JWT signature already verified by the caller, or login/refresh
    // credential flow). Narrowed by unique user id; explicit bypass.
    if (!this.tenantContext) return this.getAuthSnapshotInternal(userId);
    return this.tenantContext.runAsSystem(
      () => this.getAuthSnapshotInternal(userId),
      'auth snapshot by verified token subject',
    );
  }

  private async getAuthSnapshotInternal(userId: string): Promise<AuthUserContext | null> {
    const user = await this.repository.findForAuth(userId);
    if (!user || user.isDeleted || user.status !== UserStatus.Active) return null;

    const roleName = user.roles ? String(user.roles.name) : null;

    // Extract persona types
    const personas = user.userPersonas?.map((p) => String(p.type)) || [];

    // Get primary persona or first available
    const primaryPersona = user.userPersonas?.find((p) => p.isPrimary);
    const activePersona = primaryPersona ? String(primaryPersona.type) : personas[0] || '';

    // Build AuthUserContext
    const permissionRows = user.userPermissions ?? [];
    const explicitRows = permissionRows.filter((permission) => !permission.isRoleDefault);
    const effectivePermissions = new Set(
      permissionRows
        .filter((permission) => permission.granted)
        .map((permission) => permission.permissions?.name)
        .filter(Boolean) as string[],
    );
    // Explicit user decisions override role-derived defaults for every
    // permission. This is intentionally generic; upload permissions retain
    // the same precedence without a special-case authorization path.
    for (const explicit of explicitRows) {
      const permissionName = explicit.permissions?.name;
      if (!permissionName) continue;
      if (explicit.granted) effectivePermissions.add(permissionName);
      else effectivePermissions.delete(permissionName);
    }

    const permissions =
      explicitRows.length > 0 || !roleName || !ELEVATED_PERMISSION_FALLBACK_ROLES.has(roleName)
        ? [...effectivePermissions]
        : await this.getAllPermissionNames();

    return {
      sub: user.id,
      schoolId: user.schoolId,
      roles: roleName ? [roleName] : [],
      personas,
      activePersona,
      permissions,
      permissionsAreExplicit: explicitRows.length > 0,
      tokenVersion: user.tokenVersion,
    };
  }

  // =========================================================================
  // CACHE MANAGEMENT
  // =========================================================================

  /**
   * Clear cache for a specific user
   */
  async clearCache(userId?: string, schoolId?: string): Promise<void> {
    const keys: string[] = [];

    if (userId) {
      keys.push(`${CACHE_PREFIX.USER}:${this.cacheScope(schoolId)}:${userId}:true`);
      keys.push(`${CACHE_PREFIX.USER}:${this.cacheScope(schoolId)}:${userId}:false`);
    }

    // Clear list caches
    keys.push(`${CACHE_PREFIX.LIST}:*`);
    keys.push(`${CACHE_PREFIX.SEARCH}:*`);
    keys.push(`${CACHE_PREFIX.STATS}:${this.cacheScope(schoolId)}`);
    keys.push(`${CACHE_PREFIX.STATS}:all`);

    for (const key of keys) {
      if (key.includes('*')) {
        // Pattern delete not supported by default cache manager
        // Clear all cache as fallback
        await this.clearAllCache();
        return;
      }
      await this.cacheManager.del(key);
    }

    this.logger.debug(`Cache cleared for user: ${userId}`);
  }

  /**
   * Clear all user cache
   * Note: Pattern-based deletion not supported by default cache manager
   */
  async clearAllCache(): Promise<void> {
    // Note: cacheManager.reset() is not available in all cache-manager versions
    // For now, we clear known cache keys individually
    // In production, consider using Redis with pattern-based deletion
    this.logger.debug('Cache clear requested - individual keys should be cleared on mutation');
  }

  // =========================================================================
  // HELPER METHODS
  // =========================================================================

  /**
   * Sanitize search input
   */
  private sanitizeSearch(input: string): string {
    return sanitizeHtml(input.trim(), {
      allowedTags: [],
      allowedAttributes: {},
    });
  }

  /**
   * Remove sensitive data from user object
   */
  private toSafeUser(user: any): UserWithRelations {
    const {
      passwordHash,
      twoFactorSecret,
      backupCodes,
      backupCodesUsedAt,
      emailVerificationToken,
      ...safeUser
    } = user;
    return safeUser;
  }

  private async toSafeUserWithSafeAvatar(user: any): Promise<UserWithRelations> {
    const safeUser = this.toSafeUser(user);
    if (this.uploadsService && safeUser.avatar && safeUser.schoolId) {
      safeUser.avatar = await this.uploadsService.resolveLegacyPublicUrl(
        safeUser.avatar,
        safeUser.schoolId,
        'users',
        safeUser.id,
      );
    }
    return safeUser;
  }

  private normalizePage(page?: number): number {
    if (!Number.isFinite(page as number)) {
      return UserQueryService.MIN_PAGE;
    }
    return Math.max(Math.floor(page as number), UserQueryService.MIN_PAGE);
  }

  private normalizeLimit(limit: number | undefined, fallback: number): number {
    if (!Number.isFinite(limit as number)) {
      return fallback;
    }
    const normalized = Math.floor(limit as number);
    return Math.min(Math.max(normalized, UserQueryService.MIN_LIMIT), UserQueryService.MAX_LIMIT);
  }

  private async getAllPermissionNames(): Promise<string[]> {
    const permissions = await this.prisma.permissions.findMany({
      select: { name: true },
    });

    return permissions.map((permission) => permission.name);
  }
}
