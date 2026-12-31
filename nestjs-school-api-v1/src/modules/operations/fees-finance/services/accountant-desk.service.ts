import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { TenantContextService } from '../../../../common/tenant/tenant-context.service';
import {
  FINANCE_DEFINITIONS,
  collectedInPeriod,
  money2,
  obligationsSql,
  outstandingTotal,
  overdueSummary,
  reportCurrency,
  schoolWindowFor,
  studentCreditTotal,
} from '../../../../common/finance/finance-definitions';
import { FeesFinanceService } from '../fees-finance.service';

/**
 * مكتب المحاسب — شاشة واحدة.
 * Aggregation only: every number comes from common/finance/finance-definitions
 * (one definition per number) or from the existing day-close builder, so the
 * desk can never disagree with school-day, reports, receipt or Excel.
 */
@Injectable()
export class AccountantDeskService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
    private readonly feesFinance: FeesFinanceService,
  ) {}

  private async studentCard(schoolId: string, studentId: string, currency: string | null, todayOnly: Date) {
    const [student, outstanding, overdue, credit] = await Promise.all([
      this.prisma.students.findFirst({
        where: { id: studentId, schoolId },
        select: {
          id: true,
          studentCode: true,
          users: { select: { fullName: true, nameAr: true } },
          classes: { select: { name: true, nameAr: true } },
          gradeLevels: { select: { name: true, nameAr: true } },
        },
      }),
      outstandingTotal(this.prisma, { schoolId, studentId, currency }),
      overdueSummary(this.prisma, { schoolId, studentId, currency }, todayOnly),
      studentCreditTotal(this.prisma, schoolId, studentId),
    ]);
    if (!student) return null;
    return {
      studentId: student.id,
      studentCode: student.studentCode,
      name: student.users?.fullName ?? '',
      nameAr: student.users?.nameAr ?? null,
      className: student.classes?.nameAr || student.classes?.name || null,
      gradeName: student.gradeLevels?.nameAr || student.gradeLevels?.name || null,
      outstanding,
      overdue: overdue.overdueTotal,
      dueToday: overdue.dueTodayTotal,
      creditBalance: credit,
    };
  }

  /** Student search for the desk: name / code / class, accountant-safe. */
  async searchStudents(schoolId: string, search: string) {
    return this.tenantContext.runAsSystem(async () => {
      const q = (search || '').trim();
      const rows = await this.prisma.students.findMany({
        where: {
          schoolId,
          isDeleted: false,
          ...(q
            ? {
                OR: [
                  { studentCode: { contains: q, mode: 'insensitive' } },
                  { users: { fullName: { contains: q, mode: 'insensitive' } } },
                  { users: { nameAr: { contains: q, mode: 'insensitive' } } },
                  { classes: { name: { contains: q, mode: 'insensitive' } } },
                  { classes: { nameAr: { contains: q, mode: 'insensitive' } } },
                ],
              }
            : {}),
        },
        take: 20,
        orderBy: { studentCode: 'asc' },
        select: {
          id: true, studentCode: true,
          users: { select: { fullName: true, nameAr: true } },
          classes: { select: { name: true, nameAr: true } },
          gradeLevels: { select: { name: true, nameAr: true } },
        },
      });
      return rows.map((row) => ({
        id: row.id,
        studentCode: row.studentCode,
        name: row.users?.fullName ?? '',
        nameAr: row.users?.nameAr ?? null,
        className: row.classes?.nameAr || row.classes?.name || null,
        gradeName: row.gradeLevels?.nameAr || row.gradeLevels?.name || null,
      }));
    });
  }

  /** Overview strip + overdue queue + my expected cash, one call. */
  async today(schoolId: string, user: any, now = new Date()) {
    return this.tenantContext.runAsSystem(async () => {
      const win = await schoolWindowFor(this.prisma, schoolId, now);
      const currency = await reportCurrency(this.prisma, schoolId);
      const obligations = obligationsSql({ schoolId, currency });
      const [collected, overdue, expenses, expenseReversals, queue, dayClose, myClose] = await Promise.all([
        collectedInPeriod(this.prisma, schoolId, win.startUtc, win.endUtc, { currency }),
        overdueSummary(this.prisma, { schoolId, currency }, win.dateOnly),
        this.prisma.financeExpense.aggregate({
          where: {
            schoolId,
            ...(currency ? { currency } : {}),
            status: { in: ['POSTED', 'REVERSED'] },
            date: win.dateOnly,
          },
          _sum: { amount: true },
          _count: true,
        }),
        this.prisma.financeExpense.aggregate({
          where: {
            schoolId,
            ...(currency ? { currency } : {}),
            status: 'REVERSED',
            reversedAt: { gte: win.startUtc, lt: win.endUtc },
          },
          _sum: { amount: true },
        }),
        this.prisma.$queryRaw<any[]>(Prisma.sql`
          SELECT o."studentId" AS "studentId", s."studentCode" AS "studentCode",
                 u."nameAr" AS "nameAr", u."fullName" AS "fullName",
                 SUM(o.amount) FILTER (WHERE o."dueDate" < ${win.dateOnly}::date) AS overdue,
                 SUM(o.amount) FILTER (WHERE o."dueDate" = ${win.dateOnly}::date) AS due_today,
                 MIN(o."dueDate") AS oldest_due
          FROM (${obligations}) o
          JOIN "students" s ON s."_id" = o."studentId"
          JOIN "users" u ON u."_id" = s."userId"
          WHERE o."dueDate" <= ${win.dateOnly}::date
          GROUP BY o."studentId", s."studentCode", u."nameAr", u."fullName"
          ORDER BY overdue DESC NULLS LAST, due_today DESC NULLS LAST
          LIMIT 30`),
        this.feesFinance
          .getDayCloseSummary({ date: win.date, cashierUserId: user?.id }, user, schoolId)
          .catch(() => null),
        this.prisma.feeDayCloseSnapshots.findFirst({
          where: { schoolId, closeDate: win.dateOnly, cashierKey: user?.id || '' },
          select: { id: true, createdAt: true },
        }),
      ]);
      const expensesToday = money2(
        new Prisma.Decimal(expenses._sum.amount ?? 0).minus(expenseReversals._sum.amount ?? 0),
      );
      return {
        date: win.date,
        timeZone: win.timeZone,
        currency,
        collectedTodayNet: collected.net,
        collectedTodayLabelAr: FINANCE_DEFINITIONS.netCollectedPeriod.labelAr,
        overdueTotal: overdue.overdueTotal,
        overdueStudents: overdue.overdueStudents,
        overdueLabelAr: FINANCE_DEFINITIONS.overdue.labelAr,
        dueTodayTotal: overdue.dueTodayTotal,
        dueTodayLabelAr: FINANCE_DEFINITIONS.dueToday.labelAr,
        expensesToday,
        expensesTodayCount: expenses._count,
        myExpectedCash: dayClose ? money2((dayClose as any).expectedCashTotal) : null,
        myDayClose: dayClose ? { ...(dayClose as any), alreadyClosed: Boolean(myClose), closedAt: myClose?.createdAt ?? null } : null,
        queue: queue.map((row) => ({
          studentId: row.studentId,
          studentCode: row.studentCode,
          name: row.fullName,
          nameAr: row.nameAr,
          overdue: money2(row.overdue),
          dueToday: money2(row.due_today),
          oldestDueDate: row.oldest_due,
        })),
      };
    });
  }

  /** Everything about one student + siblings, one call, no navigation. */
  async student(schoolId: string, studentId: string, now = new Date()) {
    return this.tenantContext.runAsSystem(async () => {
      const win = await schoolWindowFor(this.prisma, schoolId, now);
      const currency = await reportCurrency(this.prisma, schoolId);
      const card = await this.studentCard(schoolId, studentId, currency, win.dateOnly);
      if (!card) throw new NotFoundException('الطالب غير موجود في هذه المدرسة');

      const parentLinks = await this.prisma.parentStudents.findMany({
        where: { schoolId, studentId },
        select: { parentId: true },
      });
      const parentIds = parentLinks.map((l) => l.parentId).filter(Boolean) as string[];
      const siblingLinks = parentIds.length
        ? await this.prisma.parentStudents.findMany({
            where: { schoolId, parentId: { in: parentIds }, studentId: { not: studentId } },
            select: { studentId: true },
          })
        : [];
      const siblingIds = [...new Set(siblingLinks.map((l) => l.studentId).filter(Boolean) as string[])];

      const [invoices, wallet, recentPayments, siblings, credits] = await Promise.all([
        this.prisma.feeInvoices.findMany({
          where: { schoolId, studentId, isVoided: false },
          orderBy: [{ balanceAmount: 'desc' }, { dueDate: 'asc' }],
          take: 30,
          select: {
            id: true, invoiceNumber: true, title: true, status: true, currency: true,
            totalAmount: true, paidAmount: true, balanceAmount: true, dueDate: true,
            isLocked: true, structureId: true, academicYearId: true,
            installments: {
              orderBy: { sequenceNo: 'asc' },
              select: { id: true, sequenceNo: true, amount: true, paidAmount: true, balance: true, dueDate: true, status: true },
            },
          },
        }),
        this.prisma.studentWallets.findFirst({
          where: { schoolId, studentId },
          select: { id: true, balance: true, isFrozen: true },
        }),
        this.prisma.feePayments.findMany({
          where: { schoolId, studentId },
          orderBy: { paymentDate: 'desc' },
          take: 8,
          select: {
            id: true, amount: true, reversedAmount: true, method: true, paymentDate: true,
            receiptNumber: true, invoiceId: true,
          },
        }),
        Promise.all(siblingIds.map((id) => this.studentCard(schoolId, id, currency, win.dateOnly))),
        this.prisma.feeStudentCredits.findMany({
          where: { schoolId, studentId, remainingAmount: { gt: 0 } },
          orderBy: { createdAt: 'asc' },
          select: { id: true, remainingAmount: true, currency: true, reason: true, createdAt: true },
        }),
      ]);

      // Activity invoices carry no fee structure; label them so the desk
      // shows رسوم نشاط instead of a bare title.
      const structureIds = invoices.map((i) => i.structureId).filter(Boolean) as string[];
      const structures = structureIds.length
        ? await this.prisma.feeStructures.findMany({
            where: { schoolId, id: { in: structureIds } },
            select: { id: true, feeType: true },
          })
        : [];
      const feeTypeByStructure = new Map(structures.map((s) => [s.id, s.feeType]));

      const dueNowOf = (invoice: (typeof invoices)[number]) => {
        const open = invoice.installments.filter((i) => Number(i.balance) > 0);
        if (!open.length) return Number(invoice.balanceAmount) > 0 ? money2(invoice.balanceAmount) : 0;
        const due = open.filter((i) => new Date(i.dueDate) <= win.dateOnly);
        const rows = due.length ? due : [open[0]];
        return money2(rows.reduce((sum, i) => sum + Number(i.balance), 0));
      };

      return {
        date: win.date,
        currency,
        student: card,
        labels: {
          outstanding: FINANCE_DEFINITIONS.outstandingAllYears.labelAr,
          overdue: FINANCE_DEFINITIONS.overdue.labelAr,
          dueToday: FINANCE_DEFINITIONS.dueToday.labelAr,
          credit: FINANCE_DEFINITIONS.studentCredit.labelAr,
        },
        invoices: invoices.map((invoice) => ({
          id: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          title: invoice.title,
          feeType: invoice.structureId ? feeTypeByStructure.get(invoice.structureId) ?? null : 'ACTIVITY',
          isActivity: !invoice.structureId,
          status: invoice.status,
          currency: invoice.currency,
          totalAmount: money2(invoice.totalAmount),
          paidAmount: money2(invoice.paidAmount),
          balanceAmount: money2(invoice.balanceAmount),
          dueDate: invoice.dueDate,
          isLocked: invoice.isLocked,
          collectable: Number(invoice.balanceAmount) > 0 && !invoice.isLocked,
          dueNow: dueNowOf(invoice),
          installments: invoice.installments.map((i) => ({
            id: i.id,
            sequenceNo: i.sequenceNo,
            amount: money2(i.amount),
            paidAmount: money2(i.paidAmount),
            balance: money2(i.balance),
            dueDate: i.dueDate,
            status: i.status,
            isOverdue: Number(i.balance) > 0 && new Date(i.dueDate) < win.dateOnly,
            isDueToday: Number(i.balance) > 0 && new Date(i.dueDate).getTime() === win.dateOnly.getTime(),
          })),
        })),
        wallet: wallet
          ? { id: wallet.id, balance: money2(wallet.balance), isFrozen: wallet.isFrozen }
          : null,
        credits: credits.map((c) => ({
          id: c.id, remainingAmount: money2(c.remainingAmount), currency: c.currency,
          reason: c.reason, createdAt: c.createdAt,
        })),
        siblings: siblings.filter(Boolean),
        recentPayments: recentPayments.map((p) => ({
          id: p.id,
          amount: money2(p.amount),
          reversedAmount: money2(p.reversedAmount),
          netAmount: money2(new Prisma.Decimal(p.amount).minus(p.reversedAmount ?? 0)),
          method: p.method,
          paymentDate: p.paymentDate,
          receiptNumber: p.receiptNumber,
          invoiceId: p.invoiceId,
        })),
      };
    });
  }

  /**
   * تطبيق رصيد دائن على فاتورة: consumes open student credits FIFO,
   * settles installments, posts DEBIT student-credit liability /
   * CREDIT student receivable. Never a discount, never silent netting.
   */
  async applyCredit(
    schoolId: string,
    studentId: string,
    dto: { invoiceId: string; amount?: number; idempotencyKey?: string },
    user: any,
  ) {
    return this.feesFinance.applyStudentCreditToInvoice(schoolId, studentId, dto, user);
  }
}
