import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../logger/logger.service';
import { DEFAULT_COUNTER_KEYS } from './constants/counter-presets';
import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';

@Injectable()
export class CountersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {}

  async getSummary(schoolId: string, moduleName: string, scope = 'list') {
    const module = this.normalizeModuleName(moduleName);
    const normalizedScope = this.normalizeScope(scope);
    let rows: { counterKey: string; value: number; updatedAt: Date }[] = [];
    try {
      rows = await this.prisma.$queryRaw<{ counterKey: string; value: number; updatedAt: Date }[]>`
        SELECT "counterKey", "value", "updatedAt"
        FROM "moduleCounters"
        WHERE "schoolId" = ${schoolId}::uuid
          AND "module" = ${module}
          AND "scope" = ${normalizedScope}
        ORDER BY "counterKey" ASC
      `;
    } catch (error) {
      if (this.isModuleCountersTableMissing(error)) {
        this.logger.warn(
          `moduleCounters table is missing. Returning empty counters for module=${module}, scope=${normalizedScope}.`,
          'CountersService',
        );
        return this.buildEmptySummary(module, normalizedScope);
      }
      throw error;
    }

    const counters = rows.reduce<Record<string, number>>((acc, row) => {
      acc[row.counterKey] = row.value;
      return acc;
    }, {});

    const updatedAt = rows.reduce<Date | null>((latest, row) => {
      if (!latest || row.updatedAt > latest) return row.updatedAt;
      return latest;
    }, null);

    return { module, scope: normalizedScope, counters, updatedAt };
  }

  async ensurePresetCounters(
    schoolId: string,
    moduleName: string,
    scope = 'list',
    extraKeys: string[] = [],
  ) {
    const keys = [
      ...new Set([...DEFAULT_COUNTER_KEYS, ...extraKeys.map((k) => this.normalizeCounterKey(k))]),
    ];

    await this.incrementCounters(
      schoolId,
      moduleName,
      Object.fromEntries(keys.map((key) => [key, 0])),
      scope,
    );

    return this.getSummary(schoolId, moduleName, scope);
  }

  async incrementCounters(
    schoolId: string,
    moduleName: string,
    changes: Record<string, number>,
    scope = 'list',
    tx?: Prisma.TransactionClient,
  ) {
    const module = this.normalizeModuleName(moduleName);
    const normalizedScope = this.normalizeScope(scope);

    const normalizedChanges = Object.entries(changes)
      .filter(([, delta]) => Number.isFinite(delta))
      .map(([key, delta]) => ({ key: this.normalizeCounterKey(key), delta: Math.trunc(delta) }))
      .filter(({ delta }) => delta !== 0 || Object.values(changes).every((v) => v === 0));

    if (normalizedChanges.length === 0) {
      return this.getSummary(schoolId, module, normalizedScope);
    }

    const client = tx ?? this.prisma;

    try {
      for (const { key, delta } of normalizedChanges) {
        await client.$executeRaw`
            INSERT INTO "moduleCounters" (
              "_id",
              "schoolId",
              "module",
              "scope",
              "counterKey",
              "value",
              "createdAt",
              "updatedAt"
            )
            VALUES (
              ${randomUUID()}::uuid,
              ${schoolId}::uuid,
              ${module},
              ${normalizedScope},
              ${key},
              GREATEST(${delta}, 0),
              NOW(),
              NOW()
            )
            ON CONFLICT ("schoolId", "module", "scope", "counterKey")
            DO UPDATE
            SET
              "value" = GREATEST("moduleCounters"."value" + ${delta}, 0),
              "updatedAt" = NOW();
          `;
      }
    } catch (error) {
      if (this.isModuleCountersTableMissing(error)) {
        this.logger.warn(
          `moduleCounters table is missing. Skipping counters update for module=${module}, scope=${normalizedScope}.`,
          'CountersService',
        );
        return this.buildEmptySummary(module, normalizedScope);
      }
      throw error;
    }

    this.logger.debug(
      `Counters updated for module=${module}, school=${schoolId}, scope=${normalizedScope}`,
      'CountersService',
    );

    return this.getSummary(schoolId, module, normalizedScope);
  }

  async transitionStatus(
    schoolId: string,
    moduleName: string,
    fromStatus: string,
    toStatus: string,
    scope = 'list',
    tx?: Prisma.TransactionClient,
  ) {
    const fromKey = this.normalizeCounterKey(fromStatus);
    const toKey = this.normalizeCounterKey(toStatus);

    return this.incrementCounters(
      schoolId,
      moduleName,
      {
        [fromKey]: -1,
        [toKey]: 1,
      },
      scope,
      tx,
    );
  }

  private normalizeModuleName(value: string): string {
    return value.trim().toLowerCase().replace(/\s+/g, '-');
  }

  private normalizeScope(value: string): string {
    return value.trim().toLowerCase().replace(/\s+/g, '-');
  }

  private normalizeCounterKey(value: string): string {
    return value
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '_')
      .replace(/[^a-z0-9_\-.]/g, '');
  }

  private buildEmptySummary(module: string, scope: string) {
    return {
      module,
      scope,
      counters: {},
      updatedAt: null as Date | null,
    };
  }

  private isModuleCountersTableMissing(error: unknown): boolean {
    const anyError = error as { code?: string; meta?: Record<string, unknown>; message?: string };
    const message = String(anyError?.message || '');
    const sqlCode = String(anyError?.meta?.['code'] || '');

    return (
      anyError?.code === 'P2010' &&
      (sqlCode === '42P01' ||
        message.includes('relation "moduleCounters" does not exist') ||
        message.includes('relation "module_counters" does not exist'))
    );
  }
}
