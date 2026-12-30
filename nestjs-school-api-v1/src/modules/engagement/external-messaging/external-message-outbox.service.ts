import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { TenantContextService } from '../../../common/tenant/tenant-context.service';
import { SubscriptionService } from '../../platform/platform-ops/subscription.service';
import {
  MessageSenderService,
  MessageStatus,
} from '../../../shared/services/message-sender';

export type ExternalChannel = 'sms' | 'email' | 'whatsapp';
export type ExternalMessageState =
  | 'pending'
  | 'sent'
  | 'failed'
  | 'not-configured'
  | 'suppressed';

export interface EnqueueExternalMessageInput {
  schoolId: string;
  channel: ExternalChannel;
  recipient: string;
  subject?: string;
  body: string;
  /** Stable per business event, e.g. absence:<attendanceId>:<parentUserId>:sms */
  dedupeKey: string;
  kind: string;
  recipientUserId?: string;
  recipientName?: string;
  templateName?: string;
  templateParams?: string[];
  maxRetries?: number;
}

const EVENT_PREFIX = 'external.message.';
const MAX_ATTEMPTS_DEFAULT = 5;

const stateFromStatus = (status: string): ExternalMessageState => {
  switch (status) {
    case 'Completed':
      return 'sent';
    case 'NotConfigured':
      return 'not-configured';
    case 'Suppressed':
      return 'suppressed';
    case 'Failed':
    case 'DeadLetter':
      return 'failed';
    default:
      return 'pending';
  }
};

const maskRecipient = (channel: string, recipient: string): string => {
  if (channel === 'email') {
    const [name, domain] = recipient.split('@');
    return domain ? `${(name || '').slice(0, 2)}***@${domain}` : '***';
  }
  return recipient.length > 4 ? `***${recipient.slice(-4)}` : '***';
};

/**
 * Reliable external-message outbox on top of outbox_events.
 * Every row is school-bound; dedupeKey is unique per school (DB partial
 * unique index), retries are bounded with backoff, and a disabled provider
 * lands in the explicit NotConfigured state — never "sent".
 */
@Injectable()
export class ExternalMessageOutboxService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
    private readonly messageSender: MessageSenderService,
    @Optional() private readonly subscriptions?: SubscriptionService,
  ) {}

  async enqueue(
    input: EnqueueExternalMessageInput,
  ): Promise<{ id: string; created: boolean; state: ExternalMessageState }> {
    return this.tenantContext.runAsSystem(async () => {
      const existing = await this.prisma.outboxEvents.findFirst({
        where: {
          schoolId: input.schoolId,
          idempotencyScope: 'external-message',
          idempotencyKey: input.dedupeKey,
        },
        select: { id: true, status: true },
      });
      if (existing) {
        return { id: existing.id, created: false, state: stateFromStatus(existing.status) };
      }
      // Plan message limit: over-limit messages are recorded as
      // Suppressed with the Arabic reason — visible, never silently
      // dropped and never claimed sent.
      let suppressedReason: string | null = null;
      try {
        await this.subscriptions?.assertCanAdd(input.schoolId, 'messages', 1);
      } catch (error: any) {
        suppressedReason =
          error?.response?.message || error?.message || 'تم تجاوز حد رسائل الباقة هذا الشهر';
      }
      try {
        const created = await this.prisma.outboxEvents.create({
          data: {
            aggregateType: 'ExternalMessage',
            aggregateId: input.recipientUserId ?? null,
            eventType: `${EVENT_PREFIX}${input.channel}`,
            schoolId: input.schoolId,
            idempotencyScope: 'external-message',
            idempotencyKey: input.dedupeKey,
            maxRetries: input.maxRetries ?? MAX_ATTEMPTS_DEFAULT,
            status: suppressedReason ? 'Suppressed' : 'Pending',
            lastError: suppressedReason,
            payload: {
              kind: input.kind,
              channel: input.channel,
              recipient: input.recipient,
              recipientUserId: input.recipientUserId ?? null,
              recipientName: input.recipientName ?? null,
              subject: input.subject ?? null,
              body: input.body,
              templateName: input.templateName ?? null,
              templateParams: input.templateParams ?? null,
            } as Prisma.InputJsonValue,
          },
          select: { id: true },
        });
        return {
          id: created.id,
          created: true,
          state: suppressedReason ? ('suppressed' as const) : ('pending' as const),
        };
      } catch (error: any) {
        // Concurrent enqueue of the same event: the unique index decides.
        if (error?.code === 'P2002') {
          const winner = await this.prisma.outboxEvents.findFirst({
            where: {
              schoolId: input.schoolId,
              idempotencyScope: 'external-message',
              idempotencyKey: input.dedupeKey,
            },
            select: { id: true, status: true },
          });
          if (winner) {
            return { id: winner.id, created: false, state: stateFromStatus(winner.status) };
          }
        }
        throw error;
      }
    });
  }

  /** Process due pending/failed rows. Safe to call from a repeatable job. */
  async processDue(limit = 100): Promise<{
    processed: number;
    sent: number;
    failed: number;
    notConfigured: number;
  }> {
    return this.tenantContext.runAsSystem(async () => {
      // Reclaim rows stuck in Processing by a crashed worker.
      await this.prisma.outboxEvents.updateMany({
        where: {
          eventType: { startsWith: EVENT_PREFIX },
          status: 'Processing',
          updatedAt: { lt: new Date(Date.now() - 5 * 60_000) },
        },
        data: { status: 'Failed', nextRetryAt: new Date() },
      });
      const due = await this.prisma.outboxEvents.findMany({
        where: {
          eventType: { startsWith: EVENT_PREFIX },
          status: { in: ['Pending', 'Failed'] },
          OR: [{ nextRetryAt: null }, { nextRetryAt: { lte: new Date() } }],
          schoolId: { not: null },
        },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        take: limit,
      });
      const summary = { processed: 0, sent: 0, failed: 0, notConfigured: 0 };
      for (const row of due) {
        summary.processed++;
        const outcome = await this.deliver(row);
        summary[outcome]++;
      }
      return summary;
    });
  }

  /** Deliver one queued message now (admin test send). School-scoped. */
  async processOne(schoolId: string, id: string) {
    return this.tenantContext.runAsSystem(async () => {
      const row = await this.prisma.outboxEvents.findFirst({
        where: { id, schoolId, eventType: { startsWith: EVENT_PREFIX } },
      });
      if (!row) throw new NotFoundException('الرسالة غير موجودة في هذه المدرسة');
      if (row.status === 'Pending' || row.status === 'Failed') {
        await this.deliver(row as any);
      }
      const [listed] = await this.listForSchool(schoolId, { limit: 200 }).then((rows) =>
        rows.filter((r) => r.id === id),
      );
      return listed ?? { id, state: stateFromStatus(row.status) };
    });
  }

  private async deliver(row: {
    id: string;
    schoolId: string | null;
    payload: Prisma.JsonValue;
    retryCount: number;
    maxRetries: number;
  }): Promise<'sent' | 'failed' | 'notConfigured'> {
    const payload = (row.payload ?? {}) as Record<string, any>;
    const channel = payload.channel as ExternalChannel;
    // Claim the row so overlapping pollers do not double-send.
    const claimed = await this.prisma.outboxEvents.updateMany({
      where: { id: row.id, status: { in: ['Pending', 'Failed'] } },
      data: { status: 'Processing' },
    });
    if (!claimed.count) return 'failed';

    const result =
      channel === 'email'
        ? await this.messageSender.sendEmail({
            recipient: payload.recipient,
            subject: payload.subject || 'إشعار من المدرسة',
            message: payload.body,
          })
        : channel === 'whatsapp'
          ? await this.messageSender.sendWhatsApp({
              recipient: payload.recipient,
              message: payload.body,
              templateName: payload.templateName || undefined,
              templateParams: payload.templateParams || undefined,
            })
          : await this.messageSender.sendSms({
              recipient: payload.recipient,
              message: payload.body,
            });

    if (result?.status === MessageStatus.SUCCESS) {
      await this.prisma.$executeRawUnsafe(
        `UPDATE outbox_events
         SET status = 'Completed', processed_at = NOW(), last_error = NULL,
             payload = payload || $2::jsonb, updated_at = NOW()
         WHERE _id = $1::uuid`,
        row.id,
        JSON.stringify({
          provider: result.providerData?.provider ?? null,
          providerMessageId: result.messageId ?? null,
          sentAt: new Date().toISOString(),
        }),
      );
      return 'sent';
    }

    if (result?.status === MessageStatus.NOT_CONFIGURED) {
      await this.prisma.$executeRawUnsafe(
        `UPDATE outbox_events
         SET status = 'NotConfigured'::"OutboxStatus", last_error = $2,
             next_retry_at = NULL, updated_at = NOW()
         WHERE _id = $1::uuid`,
        row.id,
        (result.error || 'Provider is not configured').slice(0, 1000),
      );
      return 'notConfigured';
    }

    const attempts = row.retryCount + 1;
    const exhausted = attempts >= row.maxRetries;
    const backoffMs = Math.min(60_000 * 2 ** attempts, 3_600_000);
    await this.prisma.outboxEvents.update({
      where: { id: row.id },
      data: {
        status: exhausted ? 'DeadLetter' : 'Failed',
        retryCount: attempts,
        lastError: (result?.error || 'Provider failed').slice(0, 1000),
        nextRetryAt: exhausted ? null : new Date(Date.now() + backoffMs),
      },
    });
    return 'failed';
  }

  /** School-scoped review list for school administration. */
  async listForSchool(
    schoolId: string,
    options: { state?: ExternalMessageState; channel?: ExternalChannel; limit?: number } = {},
  ) {
    const limit = Math.min(Math.max(options.limit ?? 50, 1), 200);
    const rows = await this.tenantContext.runAsSystem(() =>
      this.prisma.$queryRawUnsafe<any[]>(
        `SELECT _id AS id, event_type AS "eventType", status::text AS status,
                payload, retry_count AS "retryCount", max_retries AS "maxRetries",
                last_error AS "lastError", created_at AS "createdAt",
                processed_at AS "processedAt"
         FROM outbox_events
         WHERE school_id = $1::uuid AND event_type LIKE 'external.message.%'
         ORDER BY created_at DESC
         LIMIT $2`,
        schoolId,
        limit,
      ),
    );
    const recipientIds = [
      ...new Set(rows.map((r) => r.payload?.recipientUserId).filter(Boolean)),
    ] as string[];
    const names = recipientIds.length
      ? await this.tenantContext.runAsSystem(() =>
          this.prisma.users.findMany({
            where: { id: { in: recipientIds }, schoolId },
            select: { id: true, fullName: true, nameAr: true },
          }),
        )
      : [];
    const nameById = new Map(names.map((u) => [u.id, u.nameAr || u.fullName]));
    return rows
      .map((row) => {
        const payload = row.payload ?? {};
        return {
          id: row.id,
          kind: payload.kind ?? null,
          recipientName: payload.recipientUserId
            ? (nameById.get(payload.recipientUserId) ?? null)
            : (payload.recipientName ?? null),
          channel: payload.channel ?? row.eventType.split('.').pop(),
          state: stateFromStatus(row.status),
          recipient: maskRecipient(payload.channel ?? '', payload.recipient ?? ''),
          subject: payload.subject ?? null,
          body: payload.body ?? null,
          attempts: row.retryCount,
          maxAttempts: row.maxRetries,
          lastError: row.lastError,
          provider: payload.provider ?? null,
          createdAt: row.createdAt,
          sentAt: payload.sentAt ?? row.processedAt ?? null,
        };
      })
      .filter(
        (row) =>
          (!options.state || row.state === options.state) &&
          (!options.channel || row.channel === options.channel),
      );
  }

  /** Requeue a failed/not-configured message of this school only. */
  async retryForSchool(schoolId: string, id: string): Promise<{ id: string; state: 'pending' }> {
    const updated = await this.tenantContext.runAsSystem(() =>
      this.prisma.$executeRawUnsafe(
        `UPDATE outbox_events
         SET status = 'Pending', retry_count = 0, next_retry_at = NOW(),
             last_error = NULL, updated_at = NOW()
         WHERE _id = $1::uuid AND school_id = $2::uuid
           AND event_type LIKE 'external.message.%'
           AND status IN ('Failed', 'DeadLetter', 'NotConfigured'::"OutboxStatus")`,
        id,
        schoolId,
      ),
    );
    if (!updated) throw new NotFoundException('External message not found for this school');
    return { id, state: 'pending' };
  }
}

