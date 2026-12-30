import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';

type OutboxStatus = 'Pending' | 'Processing' | 'Completed' | 'Failed' | 'DeadLetter';

interface CreateOutboxEventInput {
  aggregateType: string;
  aggregateId?: string;
  eventType: string;
  payload: Record<string, any>;
  schoolId?: string | null;
  idempotencyScope?: string;
  idempotencyKey?: string;
  maxRetries?: number;
}

@Injectable()
export class OutboxService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(OutboxService.name);
  }

  async createEvent(input: CreateOutboxEventInput): Promise<{ id: string }> {
    const id = randomUUID();

    await this.prisma.$executeRawUnsafe(
      `INSERT INTO outbox_events
        (_id, aggregate_type, aggregate_id, event_type, payload, status, retry_count, max_retries,
         next_retry_at, school_id, idempotency_scope, idempotency_key, created_at, updated_at)
       VALUES
        ($1::uuid, $2, $3, $4, $5::jsonb, 'Pending', 0, $6, NOW(), $7::uuid, $8, $9, NOW(), NOW())`,
      id,
      input.aggregateType,
      input.aggregateId ?? null,
      input.eventType,
      JSON.stringify(input.payload ?? {}),
      input.maxRetries ?? 10,
      input.schoolId ?? null,
      input.idempotencyScope ?? null,
      input.idempotencyKey ?? null,
    );

    return { id };
  }

  async markProcessing(id: string): Promise<void> {
    await this.updateStatus(id, 'Processing');
  }

  async markCompleted(id: string): Promise<void> {
    await this.prisma.$executeRawUnsafe(
      `UPDATE outbox_events
       SET status = 'Completed', processed_at = NOW(), updated_at = NOW()
       WHERE _id = $1::uuid`,
      id,
    );
  }

  /** Provider disabled/incomplete: explicit terminal state, no retry storm. */
  async markNotConfigured(id: string, errorMessage: string): Promise<void> {
    await this.prisma.$executeRawUnsafe(
      `UPDATE outbox_events
       SET status = 'NotConfigured'::"OutboxStatus", last_error = $2,
           next_retry_at = NULL, updated_at = NOW()
       WHERE _id = $1::uuid`,
      id,
      errorMessage.slice(0, 1000),
    );
  }

  async markSuppressed(id: string): Promise<void> {
    await this.prisma.$executeRawUnsafe(
      `UPDATE outbox_events SET status = 'Suppressed'::"OutboxStatus", last_error = 'Channel disabled by school', updated_at = NOW() WHERE _id = $1::uuid`,
      id,
    );
  }

  async markFailedAttempt(
    id: string,
    params: {
      attemptsMade: number;
      maxAttempts: number;
      errorMessage: string;
      retryDelayMs?: number;
    },
  ): Promise<void> {
    const isDeadLetter = params.attemptsMade >= params.maxAttempts;
    const nextRetryAt = new Date(Date.now() + (params.retryDelayMs ?? 5_000));
    const nextStatus: OutboxStatus = isDeadLetter ? 'DeadLetter' : 'Failed';

    await this.prisma.$executeRawUnsafe(
      `UPDATE outbox_events
       SET
         status = $2::"OutboxStatus",
         retry_count = GREATEST(retry_count, $3),
         last_error = $4,
         next_retry_at = $5,
         updated_at = NOW()
       WHERE _id = $1::uuid`,
      id,
      nextStatus,
      params.attemptsMade,
      params.errorMessage.slice(0, 1000),
      isDeadLetter ? null : nextRetryAt,
    );
  }

  private async updateStatus(id: string, status: OutboxStatus): Promise<void> {
    await this.prisma.$executeRawUnsafe(
      `UPDATE outbox_events
       SET status = $2::"OutboxStatus", updated_at = NOW()
       WHERE _id = $1::uuid`,
      id,
      status,
    );
  }
}
