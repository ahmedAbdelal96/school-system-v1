import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PaymentMethod, Prisma, TransactionType } from '@prisma/client';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { resolveSchoolCurrency } from '../../../common/finance/school-currency';
import { LedgerService } from '../ledger/ledger.service';
import { DeductWalletDto, RefundWalletTransactionDto, TopUpWalletDto } from './dto';
import { WalletEntity, WalletTransactionEntity } from './entities';
import { WalletMovementsQuery } from './dto/wallet-movements.query';
import { WalletOperationRequestDto } from './dto/wallet-operation-request.dto';
import { createHash } from 'crypto';

type WalletRecord = {
  id: string;
  schoolId: string | null;
  studentId: string | null;
  balance: Prisma.Decimal | number | string | null;
  isFrozen: boolean;
  frozenAt: Date | null;
  frozenReason: string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

type LockedWalletRecord = {
  id: string;
  schoolId: string;
  balance: Prisma.Decimal | null;
};

type WalletTransactionRecord = {
  id: string;
  schoolId: string;
  walletId: string;
  amount: Prisma.Decimal | number | string;
  transactionType: TransactionType;
  paymentMethod: PaymentMethod | null;
  idempotencyKey: string | null;
  referenceType: string | null;
  referenceId: string | null;
  reversalOfTransactionId: string | null;
  ledgerJournalId: string | null;
  note: string | null;
  balanceBefore: Prisma.Decimal | number | string | null;
  balanceAfter: Prisma.Decimal | number | string | null;
  createdBy: string | null;
  currency: string;
  createdAt: Date;
  updatedAt: Date;
};

export type WalletDeductOptions = {
  tx?: Prisma.TransactionClient;
  referenceType?: string;
  referenceId?: string | null;
  cafeteriaOrderId?: string | null;
};

export type WalletRefundOptions = {
  tx?: Prisma.TransactionClient;
  /** Set only after a payment gateway confirmed the refund (webhook). */
  gatewayConfirmed?: boolean;
  /** Partial gateway refund amount; defaults to the full original. */
  amount?: number;
};

@Injectable()
export class WalletService {
  private readonly logger = new Logger(WalletService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ledgerService: LedgerService,
  ) {}

  async searchStudents(schoolId: string, input?: string) {
    const query = input?.trim() ?? '';
    if (query.length < 2 || query.length > 100) return [];
    const students = await this.prisma.students.findMany({
      where: { schoolId, isDeleted: false, OR: [
        { studentCode: { contains: query, mode: 'insensitive' } },
        { users: { fullName: { contains: query, mode: 'insensitive' } } },
        { users: { nameAr: { contains: query, mode: 'insensitive' } } },
      ] },
      select: { id: true, studentCode: true, users: { select: { fullName: true, nameAr: true } } },
      orderBy: [{ studentCode: 'asc' }, { id: 'asc' }], take: 20,
    });
    return students.map((student) => ({ id: student.id, code: student.studentCode, name: student.users?.nameAr || student.users?.fullName || '' }));
  }

  private operationScope(schoolId: string, userId: string) { return `wallet:operations:${schoolId}:${userId}`; }

  async pendingOperations(schoolId: string, userId: string) {
    const rows = await this.prisma.idempotencyKeys.findMany({
      where: { scope: this.operationScope(schoolId, userId), status: 'Processing', resourceType: 'WalletOperation' },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 50,
    });
    const walletIds = rows.map((row) => row.resourceId).filter((id): id is string => !!id);
    const wallets = await this.prisma.studentWallets.findMany({
      where: { schoolId, id: { in: walletIds } },
      select: { id: true, students: { select: { studentCode: true, users: { select: { nameAr: true, fullName: true } } } } },
    });
    const refundIds = rows.map((row) => (row.responsePayload as { transactionId?: string } | null)?.transactionId).filter((id): id is string => !!id);
    const refunds = refundIds.length ? await this.prisma.walletTransactions.findMany({ where: { schoolId, id: { in: refundIds } }, select: { id: true, walletId: true, amount: true } }) : [];
    const currency = rows.length ? await resolveSchoolCurrency(this.prisma, schoolId) : null;
    return rows.map((row) => {
      const wallet = wallets.find((item) => item.id === row.resourceId);
      const payload = row.responsePayload as { transactionId?: string; amount?: number };
      const refund = refunds.find((item) => item.id === payload.transactionId && item.walletId === row.resourceId);
      return { ...payload, displayAmount: refund ? refund.amount.toString() : payload.amount, studentName: wallet?.students?.users?.nameAr || wallet?.students?.users?.fullName || '', studentCode: wallet?.students?.studentCode || '', currency };
    });
  }

  async registerOperation(schoolId: string, userId: string, body: WalletOperationRequestDto) {
    await this.requireWallet(schoolId, body.walletId);
    if (body.kind === 'refund') {
      const original = await this.requireTransaction(schoolId, body.transactionId!);
      if (original.walletId !== body.walletId) throw new NotFoundException('Wallet transaction not found');
      if (!body.reason?.trim() || body.reason.trim().length < 3) throw new BadRequestException('A refund reason is required');
    }
    const payload = { walletId: body.walletId, kind: body.kind, key: body.key, ...(body.kind === 'refund' ? { transactionId: body.transactionId!, reason: body.reason!.trim() } : { amount: body.amount! }) };
    const requestHash = createHash('sha256').update(JSON.stringify(payload)).digest('hex');
    const scope = this.operationScope(schoolId, userId);
    try {
      await this.prisma.idempotencyKeys.create({ data: { scope, idempotencyKey: body.key, requestHash, status: 'Processing', responsePayload: payload, resourceType: 'WalletOperation', resourceId: body.walletId, expiresAt: new Date(Date.now() + 3650 * 86400000) } });
    } catch (error: any) {
      if (error?.code !== 'P2002') throw error;
      const existing = await this.prisma.idempotencyKeys.findUnique({ where: { scope_idempotencyKey: { scope, idempotencyKey: body.key } } });
      if (!existing || existing.requestHash !== requestHash) throw new ConflictException('Operation key was reused with different details');
    }
    return payload;
  }

  async executeOperation(schoolId: string, userId: string, key: string) {
    const scope = this.operationScope(schoolId, userId);
    const record = await this.prisma.idempotencyKeys.findUnique({ where: { scope_idempotencyKey: { scope, idempotencyKey: key } } });
    if (!record || record.resourceType !== 'WalletOperation' || !record.responsePayload || typeof record.responsePayload !== 'object' || Array.isArray(record.responsePayload)) throw new NotFoundException('Wallet operation not found');
    if (record.status === 'Failed') throw new ConflictException('Wallet operation was rejected');
    const request = record.responsePayload as unknown as WalletOperationRequestDto;
    let result: WalletTransactionEntity;
    try {
      if (request.kind === 'top-up') result = await this.topUp(schoolId, request.walletId, { amount: request.amount!, paymentMethod: PaymentMethod.Cash, idempotencyKey: key }, userId);
      else if (request.kind === 'deduct') result = await this.deduct(schoolId, request.walletId, { amount: request.amount!, idempotencyKey: key }, userId);
      else if (request.kind === 'refund') result = await this.refundTransaction(schoolId, request.transactionId!, { reason: request.reason!, idempotencyKey: key }, userId);
      else throw new BadRequestException('Invalid wallet operation');
    } catch (error: any) {
      if ([400, 403, 404, 409, 422].includes(error?.status)) await this.prisma.idempotencyKeys.updateMany({ where: { id: record.id, status: 'Processing' }, data: { status: 'Failed' } });
      throw error;
    }
    await this.prisma.idempotencyKeys.updateMany({ where: { id: record.id, status: 'Processing' }, data: { status: 'Completed' } });
    return result;
  }

  async getWalletByStudent(schoolId: string, studentId: string): Promise<WalletEntity> {
    return this.ensureWalletForStudent(studentId, schoolId);
  }

  async createWalletForStudent(
    schoolId: string,
    studentId: string,
    createdBy?: string,
  ): Promise<WalletEntity> {
    return this.ensureWalletForStudent(studentId, schoolId, createdBy);
  }

  async ensureWalletForStudent(
    studentId: string,
    schoolId: string,
    createdBy?: string,
    tx?: Prisma.TransactionClient,
  ): Promise<WalletEntity> {
    return this.ensureWalletForStudentInternal(studentId, schoolId, createdBy, tx);
  }

  async provisionMissingWalletsForSchool(
    schoolId: string,
    createdBy?: string,
  ): Promise<{ createdCount: number; skippedCount: number; failedCount: number }> {
    await this.requireSchoolExists(schoolId);

    const [students, existingWallets] = await Promise.all([
      this.prisma.students.findMany({
        where: {
          schoolId,
          isDeleted: false,
        },
        select: {
          id: true,
        },
      }),
      this.prisma.studentWallets.findMany({
        where: {
          schoolId,
        },
        select: {
          studentId: true,
        },
      }),
    ]);

    const existingStudentIds = new Set(
      existingWallets.map((wallet) => wallet.studentId).filter((id): id is string => Boolean(id)),
    );

    let createdCount = 0;
    let skippedCount = 0;
    let failedCount = 0;

    for (const student of students) {
      if (existingStudentIds.has(student.id)) {
        skippedCount++;
        continue;
      }

      try {
        const existingWallet = await this.prisma.studentWallets.findFirst({
          where: { studentId: student.id },
          select: { id: true, schoolId: true },
        });

        if (existingWallet) {
          skippedCount++;
          continue;
        }

        await this.ensureWalletForStudentInternal(student.id, schoolId, createdBy);
        createdCount++;
      } catch (error) {
        failedCount++;
        this.logger.warn(
          `Failed to provision wallet for student ${student.id} in school ${schoolId}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }

    return { createdCount, skippedCount, failedCount };
  }

  async freezeWallet(
    schoolId: string,
    walletId: string,
    createdBy?: string,
  ): Promise<WalletEntity> {
    const wallet = await this.requireWallet(schoolId, walletId);

    const updated = await this.prisma.studentWallets.update({
      where: { id: wallet.id },
      data: {
        isFrozen: true,
        frozenAt: new Date(),
        frozenReason: 'Frozen by admin',
      },
    });

    this.logger.log(
      `Frozen wallet ${walletId} in school ${schoolId}${createdBy ? ` by ${createdBy}` : ''}`,
    );
    return this.mapWallet(
      updated as WalletRecord,
      await resolveSchoolCurrency(this.prisma, schoolId),
    );
  }

  async unfreezeWallet(
    schoolId: string,
    walletId: string,
    createdBy?: string,
  ): Promise<WalletEntity> {
    const wallet = await this.requireWallet(schoolId, walletId);

    const updated = await this.prisma.studentWallets.update({
      where: { id: wallet.id },
      data: {
        isFrozen: false,
        frozenAt: null,
        frozenReason: null,
      },
    });

    this.logger.log(
      `Unfroze wallet ${walletId} in school ${schoolId}${createdBy ? ` by ${createdBy}` : ''}`,
    );
    return this.mapWallet(
      updated as WalletRecord,
      await resolveSchoolCurrency(this.prisma, schoolId),
    );
  }

  async topUp(
    schoolId: string,
    walletId: string,
    dto: TopUpWalletDto,
    createdBy?: string,
  ): Promise<WalletTransactionEntity> {
    const amount = this.normalizeAmount(dto.amount);
    const wallet = await this.requireWallet(schoolId, walletId);
    const paymentMethod = dto.paymentMethod ?? PaymentMethod.Cash;
    const idempotencyKey = this.normalizeIdempotencyKey(dto.idempotencyKey);

    const transaction = await this.prisma.$transaction(async (tx) => {
      const schoolCurrency = await resolveSchoolCurrency(tx, schoolId);
      const walletBefore = await this.lockWallet(tx, schoolId, wallet.id);

      if (idempotencyKey) {
        const existing = await tx.walletTransactions.findFirst({
          where: { schoolId, walletId, idempotencyKey },
        });
        if (existing) {
          const existingRecord = existing as WalletTransactionRecord;
          if (existingRecord.transactionType !== TransactionType.Credit || !new Prisma.Decimal(existingRecord.amount).eq(amount) || existingRecord.paymentMethod !== paymentMethod) {
            throw new ConflictException('Wallet idempotency key was reused with different operation details');
          }
          if (!existingRecord.ledgerJournalId) {
            const journalId = await this.tryCreateTopUpLedgerJournal(
              schoolId,
              existingRecord,
              wallet.studentId,
              createdBy ?? null,
              tx,
            );
            if (journalId) {
              await this.safeAttachLedgerJournal(schoolId, existingRecord.id, journalId, tx);
              existingRecord.ledgerJournalId = journalId;
            }
          }
          if (!existingRecord.ledgerJournalId) throw new ConflictException('Wallet top-up requires a posted accounting journal');
          return existing as WalletTransactionRecord;
        }
      }

      const before = new Prisma.Decimal(walletBefore.balance ?? 0);
      const after = before.plus(amount);

      await tx.studentWallets.update({
        where: { id: wallet.id },
        data: {
          balance: new Prisma.Decimal(after),
        },
      });

      const created = await tx.walletTransactions.create({
        data: {
          schoolId,
          walletId: wallet.id,
          amount: new Prisma.Decimal(amount),
          transactionType: TransactionType.Credit,
          paymentMethod,
          idempotencyKey: idempotencyKey ?? null,
          referenceType: 'MANUAL_TOP_UP',
          referenceId: null,
          reversalOfTransactionId: null,
          ledgerJournalId: null,
          note: dto.note ?? null,
          balanceBefore: new Prisma.Decimal(before),
          balanceAfter: new Prisma.Decimal(after),
          createdBy: createdBy ?? null,
          currency: schoolCurrency,
        },
      });

      const journalId = await this.tryCreateTopUpLedgerJournal(
        schoolId,
        created as WalletTransactionRecord,
        wallet.studentId,
        createdBy ?? null,
        tx,
      );
      if (journalId) {
        await this.safeAttachLedgerJournal(schoolId, created.id, journalId, tx);
        (created as WalletTransactionRecord).ledgerJournalId = journalId;
      }
      if (!journalId) throw new ConflictException('Wallet top-up requires a posted accounting journal');

      return created as WalletTransactionRecord;
    });
    return this.mapTransaction(transaction);
  }

  async deduct(
    schoolId: string,
    walletId: string,
    dto: DeductWalletDto,
    createdBy?: string,
    options?: WalletDeductOptions,
  ): Promise<WalletTransactionEntity> {
    const amount = this.normalizeAmount(dto.amount);
    const wallet = await this.requireWallet(schoolId, walletId, options?.tx);
    const idempotencyKey = this.normalizeIdempotencyKey(dto.idempotencyKey);
    const referenceType = options?.referenceType ?? 'MANUAL_DEDUCTION';
    const referenceId = options?.referenceId ?? null;

    if (wallet.isFrozen) {
      throw new ConflictException('Frozen wallet cannot be debited');
    }

    const run = async (tx: Prisma.TransactionClient) => {
      const schoolCurrency = await resolveSchoolCurrency(tx, schoolId);
      await this.lockWallet(tx, schoolId, wallet.id);
      if (idempotencyKey) {
        const existing = await tx.walletTransactions.findFirst({
          where: { schoolId, walletId, idempotencyKey },
        });
        if (existing) {
          const existingRecord = existing as WalletTransactionRecord;
          if (existingRecord.transactionType !== TransactionType.Debit || !new Prisma.Decimal(existingRecord.amount).eq(amount) || (existingRecord.referenceType ?? 'MANUAL_DEDUCTION') !== referenceType || (existingRecord.referenceId ?? null) !== referenceId) {
            throw new ConflictException('Wallet idempotency key was reused with different operation details');
          }
          if (!existingRecord.ledgerJournalId) {
            const journalId = await this.tryCreateDeductLedgerJournal(
              schoolId,
              existingRecord,
              wallet.studentId,
              createdBy ?? null,
              tx,
              options?.cafeteriaOrderId ?? null,
            );
            if (journalId) {
              await this.safeAttachLedgerJournal(schoolId, existingRecord.id, journalId, tx);
              existingRecord.ledgerJournalId = journalId;
            }
          }
          if (!existingRecord.ledgerJournalId) throw new ConflictException('Wallet deduction requires a posted accounting journal');
          return existing as WalletTransactionRecord;
        }
      }

      const walletBefore = await tx.studentWallets.findFirst({
        where: { id: wallet.id, schoolId },
      });
      if (!walletBefore) {
        throw new NotFoundException('Wallet not found');
      }

      if (walletBefore.isFrozen) {
        throw new ConflictException('Frozen wallet cannot be debited');
      }

      const balanceUpdate = await tx.studentWallets.updateMany({
        where: {
          id: wallet.id,
          schoolId,
          isFrozen: false,
          balance: {
            gte: new Prisma.Decimal(amount),
          },
        },
        data: {
          balance: {
            decrement: new Prisma.Decimal(amount),
          },
        },
      });

      if (balanceUpdate.count !== 1) {
        const latestWallet = await tx.studentWallets.findFirst({
          where: { id: wallet.id, schoolId },
          select: { isFrozen: true, balance: true },
        });
        if (latestWallet?.isFrozen) {
          throw new ConflictException('Frozen wallet cannot be debited');
        }
        throw new ConflictException('Insufficient wallet balance');
      }

      const walletAfter = await tx.studentWallets.findFirst({
        where: { id: wallet.id, schoolId },
      });
      if (!walletAfter) {
        throw new NotFoundException('Wallet not found');
      }

      const after = this.toNumber(walletAfter.balance);
      const before = Number((after + amount).toFixed(2));

      const created = await tx.walletTransactions.create({
        data: {
          schoolId,
          walletId: wallet.id,
          amount: new Prisma.Decimal(amount),
          transactionType: TransactionType.Debit,
          paymentMethod: null,
          idempotencyKey: idempotencyKey ?? null,
          referenceType,
          referenceId,
          reversalOfTransactionId: null,
          ledgerJournalId: null,
          note: dto.note ?? null,
          balanceBefore: new Prisma.Decimal(before),
          balanceAfter: new Prisma.Decimal(after),
          createdBy: createdBy ?? null,
          currency: schoolCurrency,
        },
      });

      const journalId = await this.tryCreateDeductLedgerJournal(
        schoolId,
        created as WalletTransactionRecord,
        wallet.studentId,
        createdBy ?? null,
        tx,
        options?.cafeteriaOrderId ?? null,
      );
      if (journalId) {
        await this.safeAttachLedgerJournal(schoolId, created.id, journalId, tx);
        (created as WalletTransactionRecord).ledgerJournalId = journalId;
      }
      if (!journalId) throw new ConflictException('Wallet deduction requires a posted accounting journal');

      return created as WalletTransactionRecord;
    };
    const transaction = options?.tx ? await run(options.tx) : await this.prisma.$transaction(run);
    return this.mapTransaction(transaction);
  }

  async refundTransaction(
    schoolId: string,
    transactionId: string,
    dto: RefundWalletTransactionDto,
    createdBy?: string,
    options?: WalletRefundOptions,
  ): Promise<WalletTransactionEntity> {
    if (!dto.reason?.trim() || dto.reason.trim().length < 3) {
      throw new BadRequestException('A refund reason is required');
    }
    const original = await this.requireTransaction(schoolId, transactionId, options?.tx);
    if (original.transactionType === TransactionType.Refund) {
      throw new ConflictException('A refund cannot be refunded again');
    }
    if (
      original.transactionType === TransactionType.Credit &&
      original.paymentMethod === PaymentMethod.Online &&
      !options?.gatewayConfirmed
    ) {
      throw new ConflictException('Online top-up refunds require confirmed payment gateway refund');
    }
    const wallet = await this.requireWallet(schoolId, original.walletId, options?.tx);

    const idempotencyKey = this.normalizeIdempotencyKey(
      dto.idempotencyKey ?? `refund:${original.id}`,
    );
    const amount =
      options?.amount !== undefined ? this.normalizeAmount(options.amount) : this.toNumber(original.amount);
    if (new Prisma.Decimal(amount).gt(new Prisma.Decimal(original.amount))) {
      throw new BadRequestException('Refund amount exceeds the original transaction');
    }
    const isPartial = new Prisma.Decimal(amount).lt(new Prisma.Decimal(original.amount));
    const balanceDelta = original.transactionType === TransactionType.Credit ? -amount : amount;

    const run = async (tx: Prisma.TransactionClient) => {
      const schoolCurrency = await resolveSchoolCurrency(tx, schoolId);
      await this.lockWallet(tx, schoolId, wallet.id);
      if (!isPartial) {
        const existingRefund = await tx.walletTransactions.findFirst({
          where: {
            schoolId,
            walletId: wallet.id,
            reversalOfTransactionId: original.id,
            amount: new Prisma.Decimal(original.amount),
          },
        });
        if (existingRefund) {
          return existingRefund as WalletTransactionRecord;
        }
      }

      if (idempotencyKey) {
        const existing = await tx.walletTransactions.findFirst({
          where: { schoolId, walletId: wallet.id, idempotencyKey },
        });
        if (existing) {
          if (existing.transactionType !== TransactionType.Refund || existing.reversalOfTransactionId !== original.id || !new Prisma.Decimal(existing.amount).eq(amount)) {
            throw new ConflictException('Wallet idempotency key was reused with different operation details');
          }
          return existing as WalletTransactionRecord;
        }
      }

      const currentWallet = await tx.studentWallets.findFirst({
        where: { id: wallet.id, schoolId },
      });
      if (!currentWallet) {
        throw new NotFoundException('Wallet not found');
      }

      const currentBalance = new Prisma.Decimal(currentWallet.balance ?? 0);
      const nextBalance = currentBalance.plus(balanceDelta);
      if (nextBalance.isNegative()) {
        throw new ConflictException('Refund would make wallet balance negative');
      }

      await tx.studentWallets.update({
        where: { id: wallet.id },
        data: {
          balance: new Prisma.Decimal(nextBalance),
        },
      });

      const record = await tx.walletTransactions.create({
        data: {
          schoolId,
          walletId: wallet.id,
          amount: new Prisma.Decimal(amount),
          transactionType: TransactionType.Refund,
          paymentMethod: original.paymentMethod,
          idempotencyKey: idempotencyKey ?? null,
          referenceType: original.referenceType ?? 'WALLET_TRANSACTION',
          referenceId: original.referenceId ?? null,
          reversalOfTransactionId: original.id,
          ledgerJournalId: null,
          note: dto.reason,
          balanceBefore: new Prisma.Decimal(currentBalance),
          balanceAfter: new Prisma.Decimal(nextBalance),
          createdBy: createdBy ?? null,
          currency: schoolCurrency,
        },
      });

      const journalId = await this.tryCreateRefundLedgerJournal(
        schoolId,
        record as WalletTransactionRecord,
        original as WalletTransactionRecord,
        wallet.studentId,
        dto.reason,
        createdBy ?? null,
        tx,
        isPartial,
      );
      if (journalId) {
        await this.safeAttachLedgerJournal(schoolId, record.id, journalId, tx);
        (record as WalletTransactionRecord).ledgerJournalId = journalId;
      }

      return record as WalletTransactionRecord;
    };
    const createdRefund = options?.tx ? await run(options.tx) : await this.prisma.$transaction(run);

    return this.mapTransaction(createdRefund);
  }

  async listWalletMovements(schoolId: string, walletId: string, query: WalletMovementsQuery) {
    await this.requireWallet(schoolId, walletId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const from = query.dateFrom ? new Date(query.dateFrom) : undefined;
    const to = query.dateTo ? new Date(query.dateTo) : undefined;
    if (to && /^\d{4}-\d{2}-\d{2}$/.test(query.dateTo!)) to.setUTCDate(to.getUTCDate() + 1);
    if (from && to && from >= to) throw new BadRequestException('Invalid date range');
    const where: Prisma.WalletTransactionsWhereInput = {
      schoolId, walletId, ...(query.type ? { transactionType: query.type } : {}),
      ...(from || to ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lt: to } : {}) } } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.walletTransactions.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * limit, take: limit }),
      this.prisma.walletTransactions.count({ where }),
    ]);
    const reversals = items.length ? await this.prisma.walletTransactions.findMany({
      where: { schoolId, walletId, reversalOfTransactionId: { in: items.map((item) => item.id) } },
      select: { reversalOfTransactionId: true },
    }) : [];
    const reversed = new Set(reversals.map((item) => item.reversalOfTransactionId));
    return { items: items.map((item) => ({ ...this.mapTransaction(item), isReversed: reversed.has(item.id) })), total, page, limit };
  }

  async getMovementReceipt(schoolId: string, transactionId: string) {
    const transaction = await this.requireTransaction(schoolId, transactionId);
    if ((transaction.transactionType === TransactionType.Credit && transaction.paymentMethod !== PaymentMethod.Cash) || !transaction.ledgerJournalId) throw new NotFoundException('Receipt not found');
    const wallet = await this.requireWallet(schoolId, transaction.walletId);
    if (!wallet.studentId) throw new NotFoundException('Cash receipt not found');
    const [school, student, journal, reversal] = await Promise.all([
      this.prisma.schools.findFirst({ where: { id: schoolId }, select: { name: true, nameAr: true } }),
      this.prisma.students.findFirst({ where: { id: wallet.studentId, schoolId }, select: { studentCode: true, users: { select: { fullName: true, nameAr: true } } } }),
      this.prisma.ledgerJournal.findFirst({ where: { id: transaction.ledgerJournalId, schoolId, sourceType: 'WalletTransaction', sourceId: transaction.id }, select: { journalNo: true } }),
      this.prisma.walletTransactions.findFirst({ where: { schoolId, walletId: wallet.id, reversalOfTransactionId: transaction.id }, select: { id: true } }),
    ]);
    if (!school || !student || !journal) throw new NotFoundException('Cash receipt not found');
    return { schoolName: school.nameAr || school.name, studentName: student.users?.nameAr || student.users?.fullName || '', studentCode: student.studentCode, receiptNumber: journal.journalNo, amount: transaction.amount.toString(), currency: transaction.currency, createdAt: transaction.createdAt.toISOString(), isReversed: !!reversal, transactionType: transaction.transactionType, note: transaction.note };
  }

  private async ensureWalletForStudentInternal(
    studentId: string,
    schoolId: string,
    createdBy?: string,
    tx?: Prisma.TransactionClient,
  ): Promise<WalletEntity> {
    const db = tx ?? this.prisma;
    const schoolCurrency = await resolveSchoolCurrency(db, schoolId);

    await this.requireStudent(schoolId, studentId, db);

    const existing = await db.studentWallets.findFirst({
      where: { studentId },
    });

    if (existing) {
      if (existing.schoolId !== schoolId) {
        return this.moveWalletToSchool(db, existing as WalletRecord, schoolId, studentId, schoolCurrency, createdBy);
      }

      return this.mapWallet(existing as WalletRecord, schoolCurrency);
    }

    try {
      const created = await db.studentWallets.create({
        data: {
          schoolId,
          studentId,
          balance: new Prisma.Decimal(0),
          isFrozen: false,
          frozenAt: null,
          frozenReason: null,
        },
      });

      this.logger.log(
        `Created wallet for student ${studentId} in school ${schoolId}${createdBy ? ` by ${createdBy}` : ''}`,
      );

      return this.mapWallet(created as WalletRecord, schoolCurrency);
    } catch (error: any) {
      if (this.isUniqueConstraintError(error)) {
        const retry = await db.studentWallets.findFirst({
          where: { studentId },
        });

        if (retry) {
          if (retry.schoolId !== schoolId) {
            return this.moveWalletToSchool(db, retry as WalletRecord, schoolId, studentId, schoolCurrency, createdBy);
          }

          return this.mapWallet(retry as WalletRecord, schoolCurrency);
        }
      }

      throw error;
    }
  }

  /**
   * A wallet with a balance or any movement history belongs to its
   * school (and currency): reassigning the student must never carry
   * the balance into another school. Only an empty, unused wallet moves.
   */
  private async moveWalletToSchool(
    db: PrismaService | Prisma.TransactionClient,
    wallet: WalletRecord,
    schoolId: string,
    studentId: string,
    schoolCurrency: string,
    createdBy?: string,
  ): Promise<WalletEntity> {
    const balance = new Prisma.Decimal(wallet.balance ?? 0);
    const movements = await db.walletTransactions.count({ where: { walletId: wallet.id } });
    if (!balance.isZero() || movements > 0) {
      throw new ConflictException(
        'محفظة الطالب فيها رصيد أو حركات في مدرسته السابقة ولا تنتقل لمدرسة أخرى — صفِّ الرصيد أو استرده في المدرسة السابقة أولًا',
      );
    }
    const moved = await db.studentWallets.update({
      where: { id: wallet.id },
      data: { schoolId },
    });
    this.logger.log(
      `Reassigned empty wallet ${wallet.id} from school ${wallet.schoolId} to ${schoolId} for student ${studentId}${createdBy ? ` by ${createdBy}` : ''}`,
    );
    return this.mapWallet(moved as WalletRecord, schoolCurrency);
  }

  private async requireStudent(
    schoolId: string,
    studentId: string,
    client: PrismaService | Prisma.TransactionClient = this.prisma,
  ) {
    const student = await client.students.findFirst({
      where: { id: studentId, schoolId, isDeleted: false },
      select: { id: true, schoolId: true },
    });

    if (!student) {
      throw new NotFoundException('Student not found');
    }

    return student;
  }

  private async requireWallet(
    schoolId: string,
    walletId: string,
    client: PrismaService | Prisma.TransactionClient = this.prisma,
  ) {
    const wallet = await client.studentWallets.findFirst({
      where: { id: walletId, schoolId },
    });

    if (!wallet) {
      throw new NotFoundException('Wallet not found');
    }

    return wallet as WalletRecord;
  }

  private async lockWallet(
    tx: Prisma.TransactionClient,
    schoolId: string,
    walletId: string,
  ): Promise<LockedWalletRecord> {
    const wallets = await tx.$queryRaw<LockedWalletRecord[]>(Prisma.sql`
      SELECT "_id" AS "id", "schoolId", "balance"
      FROM "studentWallets"
      WHERE "_id" = ${walletId}::uuid
        AND "schoolId" = ${schoolId}::uuid
      FOR UPDATE
    `);

    const wallet = wallets[0];
    if (!wallet) {
      throw new NotFoundException('Wallet not found');
    }

    return wallet;
  }

  private async requireTransaction(
    schoolId: string,
    transactionId: string,
    client: PrismaService | Prisma.TransactionClient = this.prisma,
  ) {
    const transaction = await client.walletTransactions.findFirst({
      where: { id: transactionId, schoolId },
    });

    if (!transaction) {
      throw new NotFoundException('Wallet transaction not found');
    }

    return transaction as WalletTransactionRecord;
  }

  private async requireSchoolExists(schoolId: string): Promise<void> {
    const school = await this.prisma.schools.findFirst({
      where: { id: schoolId },
      select: { id: true },
    });

    if (!school) {
      throw new NotFoundException('School not found');
    }
  }

  private async tryCreateTopUpLedgerJournal(
    schoolId: string,
    transaction: WalletTransactionRecord,
    studentId: string | null | undefined,
    createdBy?: string | null,
    tx?: Prisma.TransactionClient,
  ) {
    const db = tx ?? this.prisma;
    const debitAccountCode = this.resolveTopUpDebitAccountCode(
      transaction.paymentMethod ?? PaymentMethod.Cash,
    );
    if (!debitAccountCode) {
      await this.handleLedgerUnavailable(
        schoolId,
        'Unsupported payment method for wallet top-up',
        db,
      );
      return null;
    }

    const missing = await this.findMissingActiveLedgerAccounts(
      schoolId,
      [debitAccountCode, '2100'],
      db,
    );
    if (missing.length > 0) {
      await this.handleLedgerUnavailable(
        schoolId,
        `Missing accounts ${missing.join(', ')} for wallet top-up`,
        db,
      );
      return null;
    }

    try {
      const journal = await this.ledgerService.createJournal(
        {
          schoolId,
          journalDate: transaction.createdAt,
          sourceType: 'WalletTransaction',
          sourceId: transaction.id,
          sourceEventType: 'CREDIT',
          description: transaction.note ?? 'Wallet top-up',
          currency: transaction.currency,
          sourceIdempotencyKey: `ledger:wallet-top-up:${transaction.id}`,
          createdBy: createdBy ?? null,
          lines: [
            {
              accountCode: debitAccountCode,
              direction: 'DEBIT',
              amount: this.toNumber(transaction.amount),
              studentId: studentId ?? null,
              walletId: transaction.walletId,
              memo: transaction.note ?? 'Wallet top-up',
            },
            {
              accountCode: '2100',
              direction: 'CREDIT',
              amount: this.toNumber(transaction.amount),
              studentId: studentId ?? null,
              walletId: transaction.walletId,
              memo: transaction.note ?? 'Wallet top-up',
            },
          ],
        },
        tx,
      );

      return journal.id;
    } catch (error) {
      this.handleLedgerFailure(
        schoolId,
        `Wallet top-up ledger journal failed for ${transaction.id}`,
        error,
      );
      return null;
    }
  }

  private async tryCreateDeductLedgerJournal(
    schoolId: string,
    transaction: WalletTransactionRecord,
    studentId: string | null | undefined,
    createdBy?: string | null,
    tx?: Prisma.TransactionClient,
    cafeteriaOrderId?: string | null,
  ) {
    const db = tx ?? this.prisma;
    const isCafeteria = transaction.referenceType === 'CAFETERIA_ORDER';
    // Cafeteria sale recognises revenue (mapped CAFETERIA_REVENUE/3200);
    // a manual deduction settles against wallet clearing (5200).
    const creditAccountCode = isCafeteria
      ? await this.ledgerService.resolveMappedCode(db, schoolId, 'CAFETERIA_REVENUE', '3200')
      : '5200';
    const liabilityCode = await this.ledgerService.resolveMappedCode(db, schoolId, 'WALLET_LIABILITY', '2100');
    if (tx) {
      await this.ledgerService.ensureBlueprintAccounts(tx, schoolId, [liabilityCode, creditAccountCode]);
    }
    const missing = await this.findMissingActiveLedgerAccounts(schoolId, [liabilityCode, creditAccountCode], db);
    if (missing.length > 0) {
      await this.handleLedgerUnavailable(
        schoolId,
        `Missing accounts ${missing.join(', ')} for wallet deduction`,
        db,
      );
      return null;
    }

    try {
      const memo = transaction.note ?? (isCafeteria ? 'Cafeteria sale' : 'Wallet deduction');
      const journal = await this.ledgerService.createJournal(
        {
          schoolId,
          journalDate: transaction.createdAt,
          sourceType: 'WalletTransaction',
          sourceId: transaction.id,
          sourceEventType: 'DEBIT',
          description: memo,
          currency: transaction.currency,
          sourceIdempotencyKey: `ledger:wallet-deduct:${transaction.id}`,
          createdBy: createdBy ?? null,
          lines: [
            {
              accountCode: liabilityCode,
              direction: 'DEBIT',
              amount: this.toNumber(transaction.amount),
              studentId: studentId ?? null,
              walletId: transaction.walletId,
              cafeteriaOrderId: cafeteriaOrderId ?? transaction.referenceId ?? null,
              memo,
            },
            {
              accountCode: creditAccountCode,
              direction: 'CREDIT',
              amount: this.toNumber(transaction.amount),
              studentId: studentId ?? null,
              walletId: transaction.walletId,
              cafeteriaOrderId: cafeteriaOrderId ?? transaction.referenceId ?? null,
              memo,
            },
          ],
        },
        tx,
      );

      return journal.id;
    } catch (error) {
      this.handleLedgerFailure(
        schoolId,
        `Wallet deduction ledger journal failed for ${transaction.id}`,
        error,
      );
      return null;
    }
  }

  private async tryCreateRefundLedgerJournal(
    schoolId: string,
    refund: WalletTransactionRecord,
    original: WalletTransactionRecord,
    studentId: string | null | undefined,
    reason: string,
    createdBy?: string | null,
    tx?: Prisma.TransactionClient,
    isPartial = false,
  ) {
    if (original.ledgerJournalId && !isPartial) {
      try {
        const reversal = await this.ledgerService.reverseJournal(
          original.ledgerJournalId,
          reason,
          createdBy ?? null,
          tx,
          {
            sourceType: 'WalletTransaction',
            sourceId: refund.id,
            sourceEventType: 'REFUND',
            sourceIdempotencyKey: `ledger:wallet-refund:${refund.id}`,
            description: reason,
          },
        );

        return reversal.id;
      } catch (error) {
        this.handleLedgerFailure(
          schoolId,
          `Wallet refund ledger reversal failed for ${refund.id}`,
          error,
        );
        return null;
      }
    }

    if (original.transactionType === TransactionType.Credit) {
      const debitAccountCode = this.resolveTopUpDebitAccountCode(
        original.paymentMethod ?? PaymentMethod.Cash,
      );
      if (!debitAccountCode) {
        await this.handleLedgerUnavailable(
          schoolId,
          'Unsupported payment method for wallet refund',
          tx ?? this.prisma,
        );
        return null;
      }

      const missing = await this.findMissingActiveLedgerAccounts(
        schoolId,
        [debitAccountCode, '2100'],
        tx ?? this.prisma,
      );
      if (missing.length > 0) {
        await this.handleLedgerUnavailable(
          schoolId,
          `Missing accounts ${missing.join(', ')} for wallet refund`,
          tx ?? this.prisma,
        );
        return null;
      }

      try {
        const journal = await this.ledgerService.createJournal(
          {
            schoolId,
            journalDate: refund.createdAt,
            sourceType: 'WalletTransaction',
            sourceId: refund.id,
            sourceEventType: 'REFUND',
            description: reason,
            currency: refund.currency,
            sourceIdempotencyKey: `ledger:wallet-refund:${refund.id}`,
            createdBy: createdBy ?? null,
            lines: [
              {
                accountCode: debitAccountCode,
                direction: 'CREDIT',
                amount: this.toNumber(refund.amount),
                studentId: studentId ?? null,
                walletId: refund.walletId,
                memo: reason,
              },
              {
                accountCode: '2100',
                direction: 'DEBIT',
                amount: this.toNumber(refund.amount),
                studentId: studentId ?? null,
                walletId: refund.walletId,
                memo: reason,
              },
            ],
          },
          tx,
        );

        return journal.id;
      } catch (error) {
        this.handleLedgerFailure(
          schoolId,
          `Wallet refund ledger journal failed for ${refund.id}`,
          error,
        );
        return null;
      }
    }

    const debitAccountCode =
      original.referenceType === 'CAFETERIA_ORDER'
        ? await this.ledgerService.resolveMappedCode(tx ?? this.prisma, schoolId, 'CAFETERIA_REVENUE', '3200')
        : '5200';
    const missing = await this.findMissingActiveLedgerAccounts(
      schoolId,
      ['2100', debitAccountCode],
      tx ?? this.prisma,
    );
    if (missing.length > 0) {
      await this.handleLedgerUnavailable(
        schoolId,
        `Missing accounts ${missing.join(', ')} for wallet refund`,
        tx ?? this.prisma,
      );
      return null;
    }

    try {
      const journal = await this.ledgerService.createJournal(
        {
          schoolId,
          journalDate: refund.createdAt,
          sourceType: 'WalletTransaction',
          sourceId: refund.id,
          sourceEventType: 'REFUND',
          description: reason,
          currency: refund.currency,
          sourceIdempotencyKey: `ledger:wallet-refund:${refund.id}`,
          createdBy: createdBy ?? null,
          lines: [
            {
              accountCode: debitAccountCode,
              direction: 'DEBIT',
              amount: this.toNumber(refund.amount),
              studentId: studentId ?? null,
              walletId: refund.walletId,
              memo: reason,
            },
            {
              accountCode: '2100',
              direction: 'CREDIT',
              amount: this.toNumber(refund.amount),
              studentId: studentId ?? null,
              walletId: refund.walletId,
              memo: reason,
            },
          ],
        },
        tx,
      );

      return journal.id;
    } catch (error) {
      this.handleLedgerFailure(
        schoolId,
        `Wallet refund ledger journal failed for ${refund.id}`,
        error,
      );
      return null;
    }
  }

  private async safeAttachLedgerJournal(
    schoolId: string,
    transactionId: string,
    journalId: string,
    tx?: Prisma.TransactionClient,
  ) {
    try {
      const db = tx ?? this.prisma;
      const attached = await db.walletTransactions.updateMany({
        where: { id: transactionId, schoolId },
        data: { ledgerJournalId: journalId },
      });
      if (attached.count !== 1) throw new Error('WalletTransactions not found');
    } catch (error) {
      this.logger.error(
        `Failed to attach ledger journal ${journalId} to wallet transaction ${transactionId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      throw new ConflictException(
        'Wallet operation rolled back because the accounting journal could not be linked',
      );
    }
  }

  private async findMissingActiveLedgerAccounts(
    schoolId: string,
    codes: string[],
    db: PrismaService | Prisma.TransactionClient = this.prisma,
  ): Promise<string[]> {
    const accounts = await db.ledgerAccount.findMany({
      where: {
        schoolId,
        code: { in: codes },
        isActive: true,
      },
      select: { code: true },
    });

    const found = new Set(accounts.map((account) => account.code));
    return codes.filter((code) => !found.has(code));
  }

  private async handleLedgerUnavailable(
    schoolId: string,
    reason: string,
    _db: PrismaService | Prisma.TransactionClient,
  ): Promise<void> {
    this.logger.warn(`Wallet ledger posting blocked for school ${schoolId}: ${reason}`);
    throw new ConflictException(
      `Wallet operation blocked: ${reason}. Configure the school's ledger before continuing.`,
    );
  }

  private handleLedgerFailure(schoolId: string, reason: string, error: unknown): void {
    this.logger.error(
      `${reason} in school ${schoolId}: ${error instanceof Error ? error.message : String(error)}`,
    );
    throw new ConflictException(
      'Wallet operation rolled back because the accounting journal could not be posted',
    );
  }

  private resolveTopUpDebitAccountCode(method: PaymentMethod | null | undefined): string | null {
    if (!method || method === PaymentMethod.Cash) {
      return '1100';
    }

    if (method === PaymentMethod.BankTransfer) {
      return '1200';
    }

    if (method === PaymentMethod.Card || method === PaymentMethod.Online) {
      return '1300';
    }

    return null;
  }

  private normalizeIdempotencyKey(key?: string | null): string | null {
    const normalized = key?.trim();
    return normalized ? normalized : null;
  }

  private isUniqueConstraintError(error: any): boolean {
    return typeof error?.code === 'string' && error.code === 'P2002';
  }

  private normalizeAmount(amount: number): number {
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0 || new Prisma.Decimal(amount).decimalPlaces() > 2) {
      throw new BadRequestException('Amount must be positive with at most two decimal places');
    }
    return amount;
  }

  private mapWallet(wallet: WalletRecord, currency: string): WalletEntity {
    return {
      id: wallet.id,
      schoolId: wallet.schoolId ?? null,
      studentId: wallet.studentId ?? null,
      balance: this.toNumber(wallet.balance),
      currency,
      isFrozen: Boolean(wallet.isFrozen),
      frozenAt: wallet.frozenAt ? wallet.frozenAt.toISOString() : null,
      frozenReason: wallet.frozenReason ?? null,
      createdAt: wallet.createdAt ? wallet.createdAt.toISOString() : null,
      updatedAt: wallet.updatedAt ? wallet.updatedAt.toISOString() : null,
    };
  }

  private mapTransaction(transaction: WalletTransactionRecord): WalletTransactionEntity {
    return {
      id: transaction.id,
      schoolId: transaction.schoolId,
      walletId: transaction.walletId,
      amount: this.toNumber(transaction.amount),
      transactionType: transaction.transactionType,
      paymentMethod: transaction.paymentMethod ?? null,
      idempotencyKey: transaction.idempotencyKey ?? null,
      referenceType: transaction.referenceType ?? null,
      referenceId: transaction.referenceId ?? null,
      reversalOfTransactionId: transaction.reversalOfTransactionId ?? null,
      ledgerJournalId: transaction.ledgerJournalId ?? null,
      note: transaction.note ?? null,
      balanceBefore:
        transaction.balanceBefore === null ? null : this.toNumber(transaction.balanceBefore),
      balanceAfter:
        transaction.balanceAfter === null ? null : this.toNumber(transaction.balanceAfter),
      createdBy: transaction.createdBy ?? null,
      currency: transaction.currency,
      createdAt: transaction.createdAt.toISOString(),
      updatedAt: transaction.updatedAt.toISOString(),
    };
  }

  private toNumber(value: Prisma.Decimal | number | string | null | undefined): number {
    if (value === null || value === undefined) {
      return 0;
    }

    if (typeof value === 'number') {
      return value;
    }

    if (typeof value === 'string') {
      return Number(value);
    }

    return value.toNumber();
  }
}
