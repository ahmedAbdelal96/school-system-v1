import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { TenantContextService } from '../../common/tenant/tenant-context.service';

/**
 * PrismaService
 * - Manages database connection with connection pooling
 * - Implements advanced query logging and monitoring
 * - Provides centralized Prisma Client instance
 * - Detects slow queries and N+1 patterns
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private queryCount = 0;
  private slowQueryThreshold = 100; // ms
  private queryCache = new Map<string, number>();
  private queryCacheClearTimer: NodeJS.Timeout | null = null;
  // Only the tenant root itself and the pre-auth rate-limit ledger are
  // excluded from central enforcement. Users/Messages/Uploads/SchoolModule
  // carry schoolId and MUST be scoped whenever a school context exists;
  // pre-auth lookups (login, verified device/webhook) run without a school
  // context or under an explicit system bypass instead.
  private readonly tenantExcludedModels = new Set<string>(['Schools', 'RateLimits']);
  private readonly unscopedQueryWarnedModels = new Set<string>();
  private readonly tenantScopedModels = new Set(
    Prisma.dmmf.datamodel.models
      .filter(
        (model) =>
          model.fields.some((field) => field.name === 'schoolId') &&
          !this.tenantExcludedModels.has(model.name),
      )
      .map((model) => model.name),
  );

  constructor(private readonly tenantContext: TenantContextService) {
    super({
      log: [
        { emit: 'event', level: 'query' },
        { emit: 'event', level: 'error' },
        { emit: 'event', level: 'warn' },
        { emit: 'event', level: 'info' },
      ],
      errorFormat: 'pretty',
      // Connection pool configuration
      datasources: {
        db: {
          url: process.env.DATABASE_URL,
        },
      },
    });

    this.setupQueryLogging();
    this.setupErrorHandling();
    this.setupTenantEnforcement();
  }

  /**
   * Setup advanced query logging
   */
  private setupQueryLogging() {
    this.$on('query' as never, (e: any) => {
      this.queryCount++;
      const duration = e.duration;
      const query = e.query;
      const params = e.params;

      // Log all queries in development
      if (process.env.NODE_ENV === 'development') {
        this.logger.debug(`[Query #${this.queryCount}] ${query}`);
        this.logger.debug(`[Params] ${params}`);
        this.logger.debug(`[Duration] ${duration}ms`);
      }

      // Detect slow queries
      if (duration > this.slowQueryThreshold) {
        this.logger.warn(`🐌 SLOW QUERY DETECTED (${duration}ms): ${query.substring(0, 100)}...`);
      }

      // Detect potential N+1 queries
      this.detectNPlusOne(query);

      // Log queries that take more than 1 second (always)
      if (duration > 1000) {
        this.logger.error(`🔴 VERY SLOW QUERY (${duration}ms): ${query.substring(0, 200)}...`);
      }
    });
  }

  /**
   * Detect potential N+1 query patterns
   */
  private detectNPlusOne(query: string) {
    // Simple N+1 detection: if same query executed multiple times in short period
    const queryKey = query.split('WHERE')[0]; // Group by query pattern
    const count = this.queryCache.get(queryKey) || 0;

    this.queryCache.set(queryKey, count + 1);

    // If same query executed > 10 times, warn about potential N+1
    if (count > 10) {
      this.logger.warn(`⚠️ POTENTIAL N+1 QUERY DETECTED: Query executed ${count} times`);
      this.logger.warn(`Pattern: ${queryKey.substring(0, 100)}...`);
    }

    // Debounced cache clear: one timer instead of one timer per query.
    // Also unref timer to avoid keeping Node process alive in tests/shutdown.
    if (this.queryCacheClearTimer) {
      clearTimeout(this.queryCacheClearTimer);
    }
    this.queryCacheClearTimer = setTimeout(() => {
      this.queryCache.clear();
      this.queryCacheClearTimer = null;
    }, 5000);
    this.queryCacheClearTimer.unref();
  }

  /**
   * Setup error handling
   */
  private setupErrorHandling() {
    this.$on('error' as never, (e: any) => {
      this.logger.error(`❌ Prisma Error: ${e.message}`);
      this.logger.error(`Target: ${e.target}`);
    });

    this.$on('warn' as never, (e: any) => {
      this.logger.warn(`⚠️ Prisma Warning: ${e.message}`);
    });

    this.$on('info' as never, (e: any) => {
      this.logger.log(`ℹ️ Prisma Info: ${e.message}`);
    });
  }

  /**
   * Enforce school scope centrally for direct school-scoped models.
   *
   * This is a fail-safe layer. Controllers/services may still pass schoolId
   * explicitly, but data leakage can no longer happen simply because a query
   * forgot to add the tenant filter.
   */
  private setupTenantEnforcement() {
    const extendedClient = this.$extends({
      query: {
        $allModels: {
          $allOperations: async ({ model, operation, args, query }) => {
            let mutableArgs = args as any;
            const schoolId = this.tenantContext.getSchoolId();

            if (!model || !this.tenantScopedModels.has(model)) {
              return query(mutableArgs);
            }

            if (this.tenantContext.isBypassed()) {
              return query(mutableArgs);
            }

            if (!schoolId) {
              // No school context and no explicit system bypass: this is a
              // pre-auth/platform/cron path. It stays allowed for now (login,
              // verified webhooks/devices, jobs), but it is exactly the
              // surface that must shrink — warn once per model so unscoped
              // tenant queries are visible instead of silent.
              if (!this.unscopedQueryWarnedModels.has(model)) {
                this.unscopedQueryWarnedModels.add(model);
                this.logger.warn(
                  `Tenant-scoped model ${model} queried without school context or explicit system bypass (${operation})`,
                );
              }
              return query(mutableArgs);
            }

            switch (operation) {
              case 'findMany':
              case 'findFirst':
              case 'findFirstOrThrow':
              case 'count':
              case 'aggregate':
              case 'groupBy':
              case 'updateMany':
              case 'deleteMany':
                mutableArgs = mutableArgs || {};
                mutableArgs.where = this.mergeSchoolWhere(mutableArgs.where, schoolId);
                return query(mutableArgs);

              case 'create':
                mutableArgs = mutableArgs || {};
                mutableArgs.data = this.enforceSchoolOnData(mutableArgs.data, schoolId);
                return query(mutableArgs);

              case 'createMany':
              case 'createManyAndReturn':
                mutableArgs = mutableArgs || {};
                mutableArgs.data = Array.isArray(mutableArgs.data)
                  ? mutableArgs.data.map((item: Record<string, unknown>) =>
                      this.enforceSchoolOnData(item, schoolId),
                    )
                  : this.enforceSchoolOnData(mutableArgs.data, schoolId);
                return query(mutableArgs);

              case 'findUnique':
              case 'findUniqueOrThrow':
                if (!(await this.recordBelongsToSchool(model, mutableArgs?.where, schoolId))) {
                  if (operation === 'findUnique') {
                    return null;
                  }
                  throw new NotFoundException(`${model} not found`);
                }
                return query(mutableArgs);

              case 'update':
              case 'delete':
                if (!(await this.recordBelongsToSchool(model, mutableArgs?.where, schoolId))) {
                  throw new NotFoundException(`${model} not found`);
                }

                if (mutableArgs?.data) {
                  mutableArgs.data = this.enforceSchoolOnData(mutableArgs.data, schoolId);
                }

                return query(mutableArgs);

              case 'upsert': {
                // Allow the create path when no record exists yet, but never
                // let an upsert touch another school's existing record.
                const existingSchoolId = await this.findRecordSchoolId(
                  model,
                  mutableArgs?.where,
                );
                if (existingSchoolId && existingSchoolId !== schoolId) {
                  throw new NotFoundException(`${model} not found`);
                }

                if (mutableArgs?.update) {
                  mutableArgs.update = this.enforceSchoolOnData(mutableArgs.update, schoolId);
                }

                if (mutableArgs?.create) {
                  mutableArgs.create = this.enforceSchoolOnData(mutableArgs.create, schoolId);
                }

                return query(mutableArgs);
              }

              default:
                return query(mutableArgs);
            }
          },
        },
      },
    });

    for (const modelName of Prisma.dmmf.datamodel.models.map((model) => model.name)) {
      const delegateName = this.getModelDelegateName(modelName);
      (this as any)[delegateName] = (extendedClient as any)[delegateName];
    }

    // Critical: transactions must run through the extended client, otherwise
    // the `tx` delegates inside $transaction callbacks bypass tenant
    // enforcement entirely (the base client's tx has no extension).
    (this as any).$transaction = (extendedClient as any).$transaction.bind(extendedClient);
  }

  private async findRecordSchoolId(
    model: string,
    where: Record<string, unknown> | undefined,
  ): Promise<string | null> {
    if (!where || Object.keys(where).length === 0) {
      return null;
    }

    const delegate = this.getModelDelegate(model);
    if (!delegate?.findFirst) {
      return null;
    }

    const record = await this.tenantContext.runWithoutEnforcement(() =>
      delegate.findFirst({
        where,
        select: { schoolId: true },
      }),
    );

    return record?.schoolId ?? null;
  }

  private mergeSchoolWhere(where: Record<string, unknown> | undefined, schoolId: string) {
    if (!where || Object.keys(where).length === 0) {
      return { schoolId };
    }

    return {
      AND: [where, { schoolId }],
    };
  }

  private enforceSchoolOnData<T extends Record<string, unknown>>(data: T, schoolId: string): T {
    if (!data || typeof data !== 'object') {
      return data;
    }

    if ('schoolId' in data && data.schoolId && data.schoolId !== schoolId) {
      throw new ForbiddenException('School scope mismatch');
    }

    return {
      ...data,
      schoolId,
    };
  }

  private async recordBelongsToSchool(
    model: string,
    where: Record<string, unknown> | undefined,
    schoolId: string,
  ): Promise<boolean> {
    if (!where || Object.keys(where).length === 0) {
      return false;
    }

    const delegate = this.getModelDelegate(model);
    if (!delegate?.findFirst) {
      return false;
    }

    const record = await this.tenantContext.runWithoutEnforcement(() =>
      delegate.findFirst({
        where: this.mergeSchoolWhere(where, schoolId),
        select: { id: true },
      }),
    );

    return Boolean(record);
  }

  private getModelDelegate(model: string): any {
    return (this as any)[this.getModelDelegateName(model)];
  }

  private getModelDelegateName(model: string): string {
    return `${model.charAt(0).toLowerCase()}${model.slice(1)}`;
  }

  /**
   * الاتصال بقاعدة البيانات عند تشغيل التطبيق
   */
  async onModuleInit() {
    try {
      await this.$connect();
      this.logger.log('✅ Connected to database successfully');
    } catch (error) {
      this.logger.error('❌ Failed to connect to database', error);
      throw error;
    }
  }

  /**
   * قطع الاتصال عند إيقاف التطبيق
   */
  async onModuleDestroy() {
    if (this.queryCacheClearTimer) {
      clearTimeout(this.queryCacheClearTimer);
      this.queryCacheClearTimer = null;
    }
    await this.$disconnect();
    this.logger.log('Disconnected from database');
  }

  /**
   * تنظيف الـ database (استخدم في Testing فقط!)
   */
  async cleanDatabase() {
    if (process.env.NODE_ENV === 'production') {
      throw new ForbiddenException('Cannot clean database in production!');
    }

    // حذف البيانات من كل الجداول
    const models = Reflect.ownKeys(this).filter((key) => key[0] !== '_' && key !== 'constructor');

    return Promise.all(
      models.map((modelKey) => {
        const model = this[modelKey as keyof this];
        if (model && typeof model === 'object' && 'deleteMany' in model) {
          return (model as any).deleteMany();
        }
        return Promise.resolve();
      }),
    );
  }

  /**
   * Enable shutdown hooks for graceful shutdown
   */
  enableShutdownHooks(app: any) {
    this.$on('beforeExit' as never, () => {
      void app.close();
    });
  }

  /**
   * Get query statistics
   */
  getQueryStats() {
    return {
      totalQueries: this.queryCount,
      slowQueryThreshold: this.slowQueryThreshold,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Reset query counter
   */
  resetQueryStats() {
    this.queryCount = 0;
    this.queryCache.clear();
    this.logger.log('Query statistics reset');
  }

  /**
   * Set slow query threshold
   */
  setSlowQueryThreshold(ms: number) {
    this.slowQueryThreshold = ms;
    this.logger.log(`Slow query threshold set to ${ms}ms`);
  }

  /**
   * Health check for database connection
   */
  async healthCheck(): Promise<boolean> {
    try {
      await this.$queryRaw`SELECT 1`;
      return true;
    } catch (error) {
      this.logger.error('Database health check failed:', error);
      return false;
    }
  }

  /**
   * Get database info
   */
  async getDatabaseInfo() {
    try {
      const result = await this.$queryRaw<Array<{ version: string }>>`SELECT version()`;
      return {
        connected: true,
        version: result[0]?.version || 'Unknown',
        queryCount: this.queryCount,
      };
    } catch (error) {
      return {
        connected: false,
        error: error.message,
      };
    }
  }
}
