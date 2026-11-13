import { ConflictException, Injectable } from '@nestjs/common';
import { createHash, randomUUID } from 'crypto';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';

interface IdempotencyRow {
  _id: string;
  scope: string;
  idempotency_key: string;
  request_hash: string;
  status: 'Processing' | 'Completed' | 'Failed';
  response_payload: unknown | null;
  expires_at: Date;
}

interface ExecuteOptions<T> {
  key?: string;
  scope: string;
  requestPayload: unknown;
  ttlSeconds?: number;
  handler: () => Promise<T>;
}

interface ExecuteResult<T> {
  result: T;
  replayed: boolean;
}

@Injectable()
export class IdempotencyService {
  private readonly DEFAULT_TTL_SECONDS = 24 * 60 * 60; // 24h

  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(IdempotencyService.name);
  }

  async execute<T>(options: ExecuteOptions<T>): Promise<ExecuteResult<T>> {
    const key = options.key?.trim();
    if (!key) {
      return { result: await options.handler(), replayed: false };
    }

    const requestHash = this.sha256(this.stableStringify(options.requestPayload));
    const now = new Date();
    const expiresAt = new Date(
      now.getTime() + (options.ttlSeconds ?? this.DEFAULT_TTL_SECONDS) * 1000,
    );

    const existing = await this.findByScopeAndKey(options.scope, key);

    if (existing && existing.expires_at > now) {
      if (existing.request_hash !== requestHash) {
        throw new ConflictException(
          'Idempotency key already used with a different request payload',
        );
      }

      if (existing.status === 'Completed' && existing.response_payload !== null) {
        return {
          result: existing.response_payload as T,
          replayed: true,
        };
      }

      if (existing.status === 'Processing') {
        throw new ConflictException(
          'Request with same idempotency key is currently being processed',
        );
      }
    }

    const recordId = existing?._id ?? randomUUID();

    await this.upsertProcessingRecord({
      id: recordId,
      scope: options.scope,
      key,
      requestHash,
      expiresAt,
    });

    try {
      const result = await options.handler();
      await this.markCompleted(recordId, result);
      return { result, replayed: false };
    } catch (error: any) {
      await this.markFailed(recordId);
      this.logger.warn(
        `Idempotent operation failed for scope=${options.scope}, key=${key}: ${error.message}`,
      );
      throw error;
    }
  }

  private async findByScopeAndKey(scope: string, key: string): Promise<IdempotencyRow | null> {
    const rows = await this.prisma.$queryRawUnsafe<IdempotencyRow[]>(
      `SELECT _id, scope, idempotency_key, request_hash, status, response_payload, expires_at
       FROM idempotency_keys
       WHERE scope = $1 AND idempotency_key = $2
       LIMIT 1`,
      scope,
      key,
    );

    return rows[0] ?? null;
  }

  private async upsertProcessingRecord(params: {
    id: string;
    scope: string;
    key: string;
    requestHash: string;
    expiresAt: Date;
  }): Promise<void> {
    await this.prisma.$executeRawUnsafe(
      `INSERT INTO idempotency_keys
        (_id, scope, idempotency_key, request_hash, status, expires_at, created_at, updated_at)
       VALUES
        ($1::uuid, $2, $3, $4, 'Processing', $5, NOW(), NOW())
       ON CONFLICT (scope, idempotency_key)
       DO UPDATE SET
         request_hash = EXCLUDED.request_hash,
         status = 'Processing',
         expires_at = EXCLUDED.expires_at,
         updated_at = NOW()`,
      params.id,
      params.scope,
      params.key,
      params.requestHash,
      params.expiresAt,
    );
  }

  private async markCompleted(id: string, payload: unknown): Promise<void> {
    await this.prisma.$executeRawUnsafe(
      `UPDATE idempotency_keys
       SET
         status = 'Completed',
         response_payload = $2::jsonb,
         response_hash = $3,
         updated_at = NOW()
       WHERE _id = $1::uuid`,
      id,
      JSON.stringify(payload ?? null),
      this.sha256(this.stableStringify(payload)),
    );
  }

  private async markFailed(id: string): Promise<void> {
    await this.prisma.$executeRawUnsafe(
      `UPDATE idempotency_keys
       SET status = 'Failed', updated_at = NOW()
       WHERE _id = $1::uuid`,
      id,
    );
  }

  private sha256(input: string): string {
    return createHash('sha256').update(input).digest('hex');
  }

  // Deterministic stringify to avoid hash drift between equivalent objects.
  private stableStringify(value: unknown): string {
    if (value === null || value === undefined) return 'null';
    if (typeof value !== 'object') return JSON.stringify(value);
    if (Array.isArray(value)) return `[${value.map((v) => this.stableStringify(v)).join(',')}]`;

    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
      a.localeCompare(b),
    );
    return `{${entries
      .map(([k, v]) => `${JSON.stringify(k)}:${this.stableStringify(v)}`)
      .join(',')}}`;
  }
}
