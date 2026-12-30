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
  // Only the tenant root itself, the pre-auth rate-limit ledger, and the
  // audit ledger are excluded from central enforcement. Audit rows carry
  // a schoolId stamp, but platform/pre-auth writes have no school context
  // and cross-school platform reads are legitimate for the owner;
  // AuditLogsService scopes every school-level read explicitly instead. Users/Messages/Uploads/SchoolModule
  // carry schoolId and MUST be scoped whenever a school context exists;
  // pre-auth lookups (login, verified device/webhook) run without a school
  // context or under an explicit system bypass instead.
  private readonly tenantExcludedModels = new Set<string>(['Schools', 'RateLimits', 'AuditLogs']);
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
   * Fail-closed contract:
   * - With a school context, every operation is scoped to that school:
   *   top-level where/data, nested create/connect/update/delete,
   *   relation filters in where, include/select relations, and scalar
   *   foreign keys pointing at tenant-owned records.
   * - With an explicit system bypass (reasoned + logged at the call
   *   site), the operation runs unscoped. Bypass sections must stay
   *   small and re-scope per school as soon as the school is known.
   * - With neither, tenant-scoped models refuse the operation. There is
   *   no fail-open path: pre-auth/platform/cron code must open an
   *   explicit bypass after verifying identity/signature.
   */
  private readonly relationFieldsByModel = new Map(
    Prisma.dmmf.datamodel.models.map((model) => [
      model.name,
      new Map(
        model.fields
          .filter((field) => field.kind === 'object')
          .map((field) => [
            field.name,
            {
              type: field.type,
              isList: field.isList,
              isRequired: field.isRequired,
              relationFromFields: field.relationFromFields ?? [],
            },
          ]),
      ),
    ]),
  );

  /**
   * Plain scalar references with no Prisma relation in their own model
   * (e.g. FeeInvoices.studentId) still point at tenant-owned records.
   * Map field name -> target model where the schema uses that field as
   * a single-field FK to exactly one model; ambiguous names are skipped.
   * Verification only rejects when the target exists in another school,
   * so free-form ids that match nothing are left to domain validation.
   */
  private readonly plainScalarFkTargets = (() => {
    const targets = new Map<string, Set<string>>();
    for (const model of Prisma.dmmf.datamodel.models) {
      for (const field of model.fields) {
        if (field.kind === 'object' && field.relationFromFields?.length === 1) {
          const fk = field.relationFromFields[0];
          if (!targets.has(fk)) targets.set(fk, new Set());
          targets.get(fk)!.add(field.type);
        }
      }
    }
    const unique = new Map<string, string>();
    for (const [fk, types] of targets) {
      if (types.size === 1 && fk !== 'schoolId') {
        unique.set(fk, [...types][0]);
      }
    }
    return unique;
  })();

  private setupTenantEnforcement() {
    const extendedClient = this.$extends({
      query: {
        $allModels: {
          $allOperations: async ({ model, operation, args, query }) => {
            let mutableArgs = args as any;
            const schoolId = this.tenantContext.getSchoolId();

            // Audit rows are stamped with the acting school at write time
            // wherever they are created (service or direct tx create), so
            // the school-level audit trail never depends on the actor's
            // later school. An explicit schoolId (platform acting on a
            // school) always wins.
            if (
              model === 'AuditLogs' &&
              schoolId &&
              (operation === 'create' || operation === 'createMany') &&
              mutableArgs?.data
            ) {
              const stamp = (row: any) =>
                row && typeof row === 'object' && !row.schoolId
                  ? { ...row, schoolId }
                  : row;
              mutableArgs = {
                ...mutableArgs,
                data: Array.isArray(mutableArgs.data)
                  ? mutableArgs.data.map(stamp)
                  : stamp(mutableArgs.data),
              };
              return query(mutableArgs);
            }

            if (!model || !this.tenantScopedModels.has(model)) {
              return query(mutableArgs);
            }

            if (this.tenantContext.isBypassed()) {
              return query(mutableArgs);
            }

            if (!schoolId) {
              throw new ForbiddenException(
                `School context is required to access ${model} (${operation}); ` +
                  'open an explicit reasoned system bypass for verified platform/pre-auth paths',
              );
            }

            mutableArgs = mutableArgs || {};
            if (mutableArgs.include) {
              mutableArgs.include = this.scopeRelationTree(model, mutableArgs.include, schoolId);
            }
            if (mutableArgs.select) {
              mutableArgs.select = this.scopeRelationTree(model, mutableArgs.select, schoolId);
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
                mutableArgs.where = this.mergeSchoolWhere(
                  this.scopeWhereRelations(model, mutableArgs.where, schoolId),
                  schoolId,
                );
                if (operation === 'updateMany' && mutableArgs.data) {
                  mutableArgs.data = await this.enforceSchoolOnData(
                    model,
                    mutableArgs.data,
                    schoolId,
                  );
                }
                return query(mutableArgs);

              case 'create':
                mutableArgs.data = await this.enforceSchoolOnData(
                  model,
                  mutableArgs.data,
                  schoolId,
                );
                return query(mutableArgs);

              case 'createMany':
              case 'createManyAndReturn':
                mutableArgs.data = Array.isArray(mutableArgs.data)
                  ? await Promise.all(
                      mutableArgs.data.map((item: Record<string, unknown>) =>
                        this.enforceSchoolOnData(model, item, schoolId),
                      ),
                    )
                  : await this.enforceSchoolOnData(model, mutableArgs.data, schoolId);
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
                  mutableArgs.data = await this.enforceSchoolOnData(
                    model,
                    mutableArgs.data,
                    schoolId,
                    mutableArgs.where,
                  );
                }

                return query(mutableArgs);

              case 'upsert': {
                // Allow the create path when no record exists yet, but never
                // let an upsert touch another school's existing record.
                const existingSchoolId = await this.findRecordSchoolId(model, mutableArgs?.where);
                if (existingSchoolId && existingSchoolId !== schoolId) {
                  throw new NotFoundException(`${model} not found`);
                }

                if (mutableArgs?.update) {
                  mutableArgs.update = await this.enforceSchoolOnData(
                    model,
                    mutableArgs.update,
                    schoolId,
                    mutableArgs.where,
                  );
                }

                if (mutableArgs?.create) {
                  mutableArgs.create = await this.enforceSchoolOnData(
                    model,
                    mutableArgs.create,
                    schoolId,
                  );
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

    // The query MUST be awaited inside the bypass scope. PrismaPromise is
    // lazy: returning it un-awaited executes it after the bypass context
    // has exited, which previously made this lookup school-scoped, return
    // null for another school's record, and let upsert take it over.
    const record = await this.tenantContext.runWithoutEnforcement(
      async () =>
        await delegate.findFirst({
          where,
          select: { schoolId: true },
        }),
      `tenant enforcement ownership lookup on ${model}`,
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

  /**
   * Scope relation filters inside a where clause so a filter can never
   * match (or probe the existence of) another school's related records.
   */
  private scopeWhereRelations(
    model: string,
    where: Record<string, unknown> | undefined,
    schoolId: string,
  ): Record<string, unknown> | undefined {
    if (!where || typeof where !== 'object') {
      return where;
    }

    const relations = this.relationFieldsByModel.get(model);
    const scoped: Record<string, unknown> = { ...where };

    for (const [key, value] of Object.entries(scoped)) {
      if ((key === 'AND' || key === 'OR' || key === 'NOT') && value && typeof value === 'object') {
        scoped[key] = Array.isArray(value)
          ? value.map((item) => this.scopeWhereRelations(model, item, schoolId))
          : this.scopeWhereRelations(model, value as Record<string, unknown>, schoolId);
        continue;
      }

      const relation = relations?.get(key);
      if (!relation || !value || typeof value !== 'object') {
        continue;
      }

      const condition = this.schoolConditionForRelation(relation.type, schoolId);
      const filter = value as Record<string, unknown>;

      if (relation.isList) {
        const next: Record<string, unknown> = { ...filter };
        for (const op of ['some', 'every', 'none']) {
          if (next[op] && typeof next[op] === 'object') {
            next[op] = this.mergeCondition(
              this.scopeWhereRelations(
                relation.type,
                next[op] as Record<string, unknown>,
                schoolId,
              ),
              condition,
            );
          }
        }
        scoped[key] = next;
      } else if ('is' in filter || 'isNot' in filter) {
        const next: Record<string, unknown> = { ...filter };
        for (const op of ['is', 'isNot']) {
          if (next[op] && typeof next[op] === 'object') {
            next[op] = this.mergeCondition(
              this.scopeWhereRelations(
                relation.type,
                next[op] as Record<string, unknown>,
                schoolId,
              ),
              condition,
            );
          }
        }
        scoped[key] = next;
      } else {
        scoped[key] = this.mergeCondition(
          this.scopeWhereRelations(relation.type, filter, schoolId),
          condition,
        );
      }
    }

    return scoped;
  }

  /**
   * Scope include/select relation trees: a relation to a tenant-owned
   * model only ever surfaces rows of the current school, even if a
   * pre-existing cross-school link exists in the data.
   */
  private scopeRelationTree(
    model: string,
    tree: Record<string, unknown>,
    schoolId: string,
  ): Record<string, unknown> {
    if (!tree || typeof tree !== 'object') {
      return tree;
    }

    const relations = this.relationFieldsByModel.get(model);
    const scoped: Record<string, unknown> = { ...tree };

    for (const [key, value] of Object.entries(scoped)) {
      if (key === '_count' && value && typeof value === 'object') {
        const count = { ...(value as Record<string, unknown>) };
        if (count.select && typeof count.select === 'object') {
          count.select = this.scopeRelationTree(
            model,
            count.select as Record<string, unknown>,
            schoolId,
          );
        }
        scoped[key] = count;
        continue;
      }

      const relation = relations?.get(key);
      if (!relation || value === false || value === undefined) {
        continue;
      }

      // Prisma rejects `where` on a required to-one include/select.
      // The parent row is already school-scoped and writes enforce
      // same-school FK targets, so only list and optional to-one
      // relations get an explicit school condition here; nested
      // include/select trees are still scoped below.
      const isRequiredToOne =
        !relation.isList && relation.isRequired && relation.relationFromFields.length > 0;
      const condition = isRequiredToOne
        ? null
        : this.schoolConditionForRelation(relation.type, schoolId);

      if (value === true) {
        scoped[key] = condition ? { where: condition } : true;
        continue;
      }

      if (typeof value === 'object') {
        const node: Record<string, unknown> = { ...(value as Record<string, unknown>) };
        if (condition) {
          node.where = this.mergeCondition(
            this.scopeWhereRelations(
              relation.type,
              node.where as Record<string, unknown> | undefined,
              schoolId,
            ),
            condition,
          );
        } else if (node.where) {
          node.where = this.scopeWhereRelations(
            relation.type,
            node.where as Record<string, unknown>,
            schoolId,
          );
        }
        if (node.include && typeof node.include === 'object') {
          node.include = this.scopeRelationTree(
            relation.type,
            node.include as Record<string, unknown>,
            schoolId,
          );
        }
        if (node.select && typeof node.select === 'object') {
          node.select = this.scopeRelationTree(
            relation.type,
            node.select as Record<string, unknown>,
            schoolId,
          );
        }
        scoped[key] = node;
      }
    }

    return scoped;
  }

  private schoolConditionForRelation(
    relatedModel: string,
    schoolId: string,
  ): Record<string, unknown> | null {
    if (relatedModel === 'Schools') {
      return { id: schoolId };
    }
    if (this.tenantScopedModels.has(relatedModel)) {
      return { schoolId };
    }
    return null;
  }

  private mergeCondition(
    where: Record<string, unknown> | undefined,
    condition: Record<string, unknown> | null,
  ): Record<string, unknown> | undefined {
    if (!condition) {
      return where;
    }
    if (!where || Object.keys(where).length === 0) {
      return condition;
    }
    return { AND: [where, condition] };
  }

  /**
   * Stamp/validate school ownership on write data, recursively through
   * nested relation writes, and verify scalar foreign keys and
   * connect/set targets belong to the current school.
   */
  private async enforceSchoolOnData<T extends Record<string, unknown>>(
    model: string,
    data: T,
    schoolId: string,
    parentWhere?: Record<string, unknown>,
  ): Promise<T> {
    if (!data || typeof data !== 'object') {
      return data;
    }

    const relations = this.relationFieldsByModel.get(model);
    const relationKeys = Object.keys(data).filter((key) => relations?.has(key));
    const result: Record<string, unknown> = { ...data };

    if (this.tenantScopedModels.has(model)) {
      if ('schoolId' in result && result.schoolId && result.schoolId !== schoolId) {
        throw new ForbiddenException('School scope mismatch');
      }

      const schoolsRelation = [...(relations?.entries() ?? [])].find(
        ([, relation]) =>
          relation.type === 'Schools' && relation.relationFromFields.includes('schoolId'),
      );

      if (relationKeys.length > 0 && schoolsRelation) {
        // Checked input: scalar schoolId cannot coexist with relation
        // operations when a schools relation exists. Connect instead.
        delete result.schoolId;
        if (!(schoolsRelation[0] in result)) {
          result[schoolsRelation[0]] = { connect: { id: schoolId } };
        }
      } else {
        result.schoolId = schoolId;
      }
    }

    // Scalar foreign keys to tenant-owned records must point at the
    // current school (the scalar equivalent of a cross-school connect).
    for (const [fieldName, relation] of relations ?? []) {
      if (relation.relationFromFields.length !== 1) {
        continue;
      }
      const fkField = relation.relationFromFields[0];
      if (fkField === 'schoolId' || !(fkField in result)) {
        continue;
      }
      const fkValue = result[fkField];
      if (typeof fkValue === 'string' && fkValue) {
        await this.assertRelatedBelongsToSchool(relation.type, { id: fkValue }, schoolId);
      }
      void fieldName;
    }

    const relationFkFields = new Set(
      [...(relations?.values() ?? [])].flatMap((relation) => relation.relationFromFields),
    );
    for (const [fieldName, value] of Object.entries(result)) {
      if (relationFkFields.has(fieldName) || fieldName === 'schoolId' || fieldName === 'id') {
        continue;
      }
      const targetModel = this.plainScalarFkTargets.get(fieldName);
      if (targetModel && typeof value === 'string' && value) {
        await this.assertRelatedBelongsToSchool(targetModel, { id: value }, schoolId);
      }
    }

    for (const key of relationKeys) {
      const relation = relations!.get(key)!;
      result[key] = await this.enforceNestedRelationWrite(
        model,
        key,
        relation,
        result[key],
        schoolId,
        parentWhere,
      );
    }

    return result as T;
  }

  private async enforceNestedRelationWrite(
    parentModel: string,
    fieldName: string,
    relation: { type: string; isList: boolean; relationFromFields: readonly string[] },
    value: unknown,
    schoolId: string,
    parentWhere?: Record<string, unknown>,
  ): Promise<unknown> {
    if (!value || typeof value !== 'object') {
      return value;
    }

    const ops = value as Record<string, unknown>;
    const knownOps = [
      'connect',
      'connectOrCreate',
      'create',
      'createMany',
      'disconnect',
      'set',
      'delete',
      'deleteMany',
      'update',
      'updateMany',
      'upsert',
    ];
    const presentOps = knownOps.filter((op) => op in ops);

    if (presentOps.length === 0) {
      // To-one shorthand update data. The parent record is already
      // verified as ours; verify the currently linked record is too.
      if (parentWhere) {
        await this.assertCurrentRelationBelongsToSchool(
          parentModel,
          fieldName,
          relation,
          parentWhere,
          schoolId,
        );
      }
      return this.enforceSchoolOnData(relation.type, ops, schoolId);
    }

    const result: Record<string, unknown> = { ...ops };
    const asArray = (input: unknown) => (Array.isArray(input) ? input : [input]);

    for (const op of presentOps) {
      const payload = result[op];

      switch (op) {
        case 'connect':
        case 'set':
        case 'disconnect':
        case 'delete': {
          // disconnect/delete with `true` or no target act on the
          // currently linked record of an already-verified parent.
          if (payload === true || payload === undefined) {
            if (parentWhere) {
              await this.assertCurrentRelationBelongsToSchool(
                parentModel,
                fieldName,
                relation,
                parentWhere,
                schoolId,
              );
            }
            break;
          }
          for (const target of asArray(payload)) {
            await this.assertRelatedBelongsToSchool(
              relation.type,
              target as Record<string, unknown>,
              schoolId,
            );
          }
          break;
        }

        case 'create': {
          result[op] = Array.isArray(payload)
            ? await Promise.all(
                payload.map((item) =>
                  this.enforceSchoolOnData(
                    relation.type,
                    item as Record<string, unknown>,
                    schoolId,
                  ),
                ),
              )
            : await this.enforceSchoolOnData(
                relation.type,
                payload as Record<string, unknown>,
                schoolId,
              );
          break;
        }

        case 'createMany': {
          const createMany = { ...(payload as Record<string, unknown>) };
          createMany.data = Array.isArray(createMany.data)
            ? await Promise.all(
                createMany.data.map((item) =>
                  this.enforceSchoolOnData(
                    relation.type,
                    item as Record<string, unknown>,
                    schoolId,
                  ),
                ),
              )
            : await this.enforceSchoolOnData(
                relation.type,
                createMany.data as Record<string, unknown>,
                schoolId,
              );
          result[op] = createMany;
          break;
        }

        case 'connectOrCreate': {
          const items = await Promise.all(
            asArray(payload).map(async (item) => {
              const entry = { ...(item as Record<string, unknown>) };
              const existingSchoolId = await this.findRecordSchoolId(
                relation.type,
                entry.where as Record<string, unknown>,
              );
              if (existingSchoolId && existingSchoolId !== schoolId) {
                throw new NotFoundException(`${relation.type} not found`);
              }
              entry.create = await this.enforceSchoolOnData(
                relation.type,
                entry.create as Record<string, unknown>,
                schoolId,
              );
              return entry;
            }),
          );
          result[op] = Array.isArray(payload) ? items : items[0];
          break;
        }

        case 'upsert': {
          const items = await Promise.all(
            asArray(payload).map(async (item) => {
              const entry = { ...(item as Record<string, unknown>) };
              const existingSchoolId = await this.findRecordSchoolId(
                relation.type,
                entry.where as Record<string, unknown>,
              );
              if (existingSchoolId && existingSchoolId !== schoolId) {
                throw new NotFoundException(`${relation.type} not found`);
              }
              entry.create = await this.enforceSchoolOnData(
                relation.type,
                entry.create as Record<string, unknown>,
                schoolId,
              );
              entry.update = await this.enforceSchoolOnData(
                relation.type,
                entry.update as Record<string, unknown>,
                schoolId,
                entry.where as Record<string, unknown>,
              );
              return entry;
            }),
          );
          result[op] = Array.isArray(payload) ? items : items[0];
          break;
        }

        case 'update': {
          const items = await Promise.all(
            asArray(payload).map(async (item) => {
              const entry = item as Record<string, unknown>;
              if (entry && typeof entry === 'object' && 'data' in entry) {
                if (entry.where) {
                  await this.assertRelatedBelongsToSchool(
                    relation.type,
                    entry.where as Record<string, unknown>,
                    schoolId,
                  );
                } else if (parentWhere) {
                  await this.assertCurrentRelationBelongsToSchool(
                    parentModel,
                    fieldName,
                    relation,
                    parentWhere,
                    schoolId,
                  );
                }
                return {
                  ...entry,
                  data: await this.enforceSchoolOnData(
                    relation.type,
                    entry.data as Record<string, unknown>,
                    schoolId,
                    entry.where as Record<string, unknown> | undefined,
                  ),
                };
              }
              // Shorthand to-one update data.
              if (parentWhere) {
                await this.assertCurrentRelationBelongsToSchool(
                  parentModel,
                  fieldName,
                  relation,
                  parentWhere,
                  schoolId,
                );
              }
              return this.enforceSchoolOnData(relation.type, entry, schoolId);
            }),
          );
          result[op] = Array.isArray(payload) ? items : items[0];
          break;
        }

        case 'updateMany': {
          const entry = { ...(payload as Record<string, unknown>) };
          entry.where = this.mergeCondition(
            this.scopeWhereRelations(
              relation.type,
              entry.where as Record<string, unknown> | undefined,
              schoolId,
            ),
            this.schoolConditionForRelation(relation.type, schoolId),
          );
          entry.data = await this.enforceSchoolOnData(
            relation.type,
            entry.data as Record<string, unknown>,
            schoolId,
          );
          result[op] = entry;
          break;
        }

        case 'deleteMany': {
          const entry = { ...(payload as Record<string, unknown>) };
          entry.where = this.mergeCondition(
            this.scopeWhereRelations(
              relation.type,
              entry.where as Record<string, unknown> | undefined,
              schoolId,
            ),
            this.schoolConditionForRelation(relation.type, schoolId),
          );
          result[op] = entry;
          break;
        }
      }
    }

    return result;
  }

  private async assertRelatedBelongsToSchool(
    relatedModel: string,
    where: Record<string, unknown>,
    schoolId: string,
  ): Promise<void> {
    if (!where || typeof where !== 'object') {
      throw new ForbiddenException('School scope mismatch');
    }

    if (relatedModel === 'Schools') {
      if (where.id !== schoolId) {
        throw new ForbiddenException('School scope mismatch');
      }
      return;
    }

    if (!this.tenantScopedModels.has(relatedModel)) {
      return;
    }

    const existingSchoolId = await this.findRecordSchoolId(relatedModel, where);
    // A platform-owned user (schoolId null, e.g. company operator as
    // createdBy) is not tenant data and may be referenced. Any other
    // tenant-owned record must belong to the current school; a missing
    // record is left for Prisma to reject as a connect/FK error.
    if (existingSchoolId && existingSchoolId !== schoolId) {
      throw new NotFoundException(`${relatedModel} not found`);
    }
    if (!existingSchoolId && relatedModel !== 'Users') {
      const exists = await this.recordExists(relatedModel, where);
      if (exists) {
        throw new NotFoundException(`${relatedModel} not found`);
      }
    }
  }

  private async assertCurrentRelationBelongsToSchool(
    parentModel: string,
    fieldName: string,
    relation: { type: string; isList: boolean },
    parentWhere: Record<string, unknown>,
    schoolId: string,
  ): Promise<void> {
    if (relation.isList || !this.tenantScopedModels.has(relation.type)) {
      return;
    }

    const delegate = this.getModelDelegate(parentModel);
    if (!delegate?.findFirst) {
      return;
    }

    const parent = await this.tenantContext.runWithoutEnforcement(
      async () =>
        await delegate.findFirst({
          where: this.mergeSchoolWhere(parentWhere, schoolId),
          select: { [fieldName]: { select: { schoolId: true } } },
        }),
      `tenant enforcement current-relation lookup on ${parentModel}.${fieldName}`,
    );

    const relatedSchoolId = parent?.[fieldName]?.schoolId;
    if (relatedSchoolId && relatedSchoolId !== schoolId) {
      throw new NotFoundException(`${relation.type} not found`);
    }
  }

  private async recordExists(model: string, where: Record<string, unknown>): Promise<boolean> {
    const delegate = this.getModelDelegate(model);
    if (!delegate?.findFirst) {
      return false;
    }
    const record = await this.tenantContext.runWithoutEnforcement(
      async () => await delegate.findFirst({ where, select: { id: true } }),
      `tenant enforcement existence lookup on ${model}`,
    );
    return Boolean(record);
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

    const record = await this.tenantContext.runWithoutEnforcement(
      async () =>
        await delegate.findFirst({
          where: this.mergeSchoolWhere(where, schoolId),
          select: { id: true },
        }),
      `tenant enforcement ownership lookup on ${model}`,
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

    return this.tenantContext.runAsSystem(
      async () =>
        await Promise.all(
          models.map((modelKey) => {
            const model = this[modelKey as keyof this];
            if (model && typeof model === 'object' && 'deleteMany' in model) {
              return (model as any).deleteMany();
            }
            return Promise.resolve();
          }),
        ),
      'cleanDatabase (non-production test utility)',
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
