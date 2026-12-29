import {
  FeeAdjustmentType,
  FeeInstallmentStatus,
  FeeInvoiceStatus,
  FeeStructureScope,
  PaymentMethod,
  Prisma,
  PrismaClient,
  StageType,
} from '@prisma/client';
import { randomUUID } from 'crypto';
import { Rng, SchoolRuntime, addDays, createManyChunked, dateOnly, weightedIndex } from './shared';

export async function seedFinanceDomain(
  prisma: PrismaClient,
  rng: Rng,
  school: SchoolRuntime,
): Promise<{ feeInvoices: number; feePayments: number }> {
  const settings = await prisma.schoolSettings.findUniqueOrThrow({
    where: { schoolId: school.schoolId }, select: { currency: true },
  });
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const overdue = (due: Date) => {
    const day = new Date(due);
    day.setHours(0, 0, 0, 0);
    return day < today;
  };
  const feeStructures: Array<Prisma.FeeStructuresCreateManyInput> = [];
  const gradeFeeMap = new Map<string, number>();
  for (const grade of school.gradeLevels) {
    const baseAmount =
      school.plan.isNursery
        ? rng.int(6500, 9200)
        : grade.stage === StageType.HighSchool
          ? rng.int(14500, 22000)
          : rng.int(9500, 15000);
    gradeFeeMap.set(grade.id, baseAmount);
    feeStructures.push({
      id: randomUUID(),
      schoolId: school.schoolId,
      academicYearId: school.activeYearId,
      gradeLevelId: grade.id,
      scope: FeeStructureScope.Grade,
      feeType: 'TUITION',
      title: `Tuition ${grade.code}`,
      titleAr: `مصروفات ${grade.code}`,
      amount: baseAmount,
      currency: settings.currency,
      installments: 3,
      isActive: true,
      createdBy: school.adminUsers[0],
    });
  }
  await createManyChunked((data) => prisma.feeStructures.createMany({ data }), feeStructures, 500);

  const invoiceRows: Array<Prisma.FeeInvoicesCreateManyInput> = [];
  const installmentRows: Array<Prisma.FeeInstallmentsCreateManyInput> = [];
  const paymentRows: Array<Prisma.FeePaymentsCreateManyInput> = [];
  const allocationRows: Array<Prisma.FeePaymentAllocationsCreateManyInput> = [];
  const adjustmentRows: Array<Prisma.FeeAdjustmentsCreateManyInput> = [];
  const reversalRows: Array<Prisma.FeePaymentReversalsCreateManyInput> = [];

  let invoiceSerial = 1;
  let receiptSerial = 1;
  for (const student of school.studentUsers) {
    const tuitionAmount = gradeFeeMap.get(student.gradeLevelId) ?? 10000;
    const invoiceFamilies = [
      { title: 'Annual Tuition', titleAr: 'المصروفات الدراسية السنوية', amount: tuitionAmount },
      ...(rng.chance(0.52)
        ? [{ title: 'Transport Service', titleAr: 'رسوم النقل', amount: school.plan.isNursery ? 2800 : 3600 }]
        : []),
    ];

    for (const inv of invoiceFamilies) {
      const invoiceId = randomUUID();
      const issuedAt = addDays(new Date('2025-09-01'), rng.int(0, 60));
      const dueDate = addDays(issuedAt, rng.int(25, 55));
      const statusRoll = weightedIndex(rng, [0.42, 0.28, 0.2, 0.1]);
      const invoiceStatus = [FeeInvoiceStatus.Paid, FeeInvoiceStatus.Partial, FeeInvoiceStatus.Overdue, FeeInvoiceStatus.Open][statusRoll];
      let paidAmount = 0;
      if (invoiceStatus === FeeInvoiceStatus.Paid) paidAmount = inv.amount;
      if (invoiceStatus === FeeInvoiceStatus.Partial) paidAmount = Number((inv.amount * rng.int(25, 80)) / 100);
      if (invoiceStatus === FeeInvoiceStatus.Overdue) paidAmount = Number((inv.amount * rng.int(0, 25)) / 100);
      const balance = Number((inv.amount - paidAmount).toFixed(2));

      const invoiceRow: Prisma.FeeInvoicesCreateManyInput = {
        id: invoiceId,
        schoolId: school.schoolId,
        studentId: student.studentId,
        academicYearId: school.activeYearId,
        structureId: null,
        invoiceNumber: `${school.plan.key.toUpperCase()}-INV-${invoiceSerial.toString().padStart(7, '0')}`,
        title: inv.title,
        totalAmount: inv.amount,
        currency: settings.currency,
        paidAmount,
        balanceAmount: balance,
        status: invoiceStatus,
        issueDate: dateOnly(issuedAt),
        dueDate: dateOnly(dueDate),
        isClosed: invoiceStatus === FeeInvoiceStatus.Paid,
        isLocked: rng.chance(0.08),
        isVoided: false,
        createdBy: school.adminUsers[0],
      };
      invoiceRows.push(invoiceRow);

      const installmentAmount = Number((inv.amount / 3).toFixed(2));
      const invoiceInstallments: Prisma.FeeInstallmentsCreateManyInput[] = [];
      let netPaid = new Prisma.Decimal(0);
      for (let seq = 1; seq <= 3; seq++) {
        const installmentId = randomUUID();
        const amount = seq === 3 ? Number((inv.amount - installmentAmount * 2).toFixed(2)) : installmentAmount;
        const paidForInstallment = 0;
        const status =
          paidForInstallment >= amount
            ? FeeInstallmentStatus.Paid
            : paidForInstallment > 0
              ? FeeInstallmentStatus.Partial
              : dueDate < new Date() && invoiceStatus !== FeeInvoiceStatus.Open
                ? FeeInstallmentStatus.Overdue
                : FeeInstallmentStatus.Open;
        const installment: Prisma.FeeInstallmentsCreateManyInput = {
          id: installmentId,
          schoolId: school.schoolId,
          invoiceId,
          sequenceNo: seq,
          amount,
          paidAmount: paidForInstallment,
          balance: Number((amount - paidForInstallment).toFixed(2)),
          dueDate: dateOnly(addDays(dueDate, (seq - 1) * 30)),
          status,
        };
        installmentRows.push(installment);
        invoiceInstallments.push(installment);
      }

      if (paidAmount > 0) {
        let remainingToAllocate = paidAmount;
        const paymentCount = paidAmount > inv.amount * 0.65 ? 2 : 1;
        for (let p = 0; p < paymentCount; p++) {
          const paymentId = randomUUID();
          const paymentAmount = p === paymentCount - 1 ? remainingToAllocate : Number(((remainingToAllocate * rng.int(35, 70)) / 100).toFixed(2));
          remainingToAllocate = Number((remainingToAllocate - paymentAmount).toFixed(2));
          const reversalAmount = rng.chance(0.03) ? Number(((paymentAmount * rng.int(10, 40)) / 100).toFixed(2)) : 0;
          paymentRows.push({
            id: paymentId,
            schoolId: school.schoolId,
            invoiceId,
            studentId: student.studentId,
            paymentDate: addDays(issuedAt, rng.int(3, 85)),
            receiptNumber: `${school.plan.key.toUpperCase()}-RCPT-${receiptSerial.toString().padStart(8, '0')}`,
            amount: paymentAmount,
            currency: settings.currency,
            reversedAmount: reversalAmount,
            method: rng.pick([PaymentMethod.Cash, PaymentMethod.Card, PaymentMethod.BankTransfer]),
            referenceNo: `REF-${school.plan.key.toUpperCase()}-${receiptSerial}`,
            note: 'Seeded payment posting',
            idempotencyKey: `idem-${school.plan.key}-${invoiceSerial}-${p + 1}`,
            receivedByUserId: school.adminUsers[2] ?? school.adminUsers[0],
            reversedAt: reversalAmount > 0 ? addDays(new Date(), -rng.int(0, 20)) : null,
            auditMeta: { source: 'seed' },
          });
          // Allocations reflect net payments and fill each installment only once.
          let remainingPayment = new Prisma.Decimal(paymentAmount).minus(reversalAmount);
          netPaid = netPaid.plus(remainingPayment);
          for (const installment of invoiceInstallments) {
            if (remainingPayment.lte(0)) break;
            const available = new Prisma.Decimal(installment.amount as number).minus(installment.paidAmount as number);
            const alloc = Prisma.Decimal.min(remainingPayment, available);
            if (alloc.lte(0)) continue;
            allocationRows.push({ id: randomUUID(), schoolId: school.schoolId, paymentId, installmentId: installment.id!, amount: alloc, currency: settings.currency });
            const paid = new Prisma.Decimal(installment.paidAmount as number).plus(alloc);
            installment.paidAmount = paid;
            installment.balance = new Prisma.Decimal(installment.amount as number).minus(paid);
            remainingPayment = remainingPayment.minus(alloc);
          }
          if (reversalAmount > 0) {
            reversalRows.push({
              id: randomUUID(),
              schoolId: school.schoolId,
              paymentId,
              invoiceId,
              studentId: student.studentId,
              amount: reversalAmount,
              currency: settings.currency,
              reason: 'Seeded correction case',
              reversedBy: school.adminUsers[2] ?? school.adminUsers[0],
              auditMeta: { source: 'seed', scenario: 'refund' },
            });
          }
          receiptSerial++;
        }
      }

      let adjustment = new Prisma.Decimal(0);
      if (rng.chance(0.09)) {
        const adjustmentType = rng.chance(0.7) ? FeeAdjustmentType.Credit : FeeAdjustmentType.Debit;
        const adjustmentAmount = rng.int(100, 650);
        adjustment = new Prisma.Decimal(adjustmentType === FeeAdjustmentType.Credit ? -adjustmentAmount : adjustmentAmount);
        adjustmentRows.push({
          id: randomUUID(),
          schoolId: school.schoolId,
          invoiceId,
          studentId: student.studentId,
          type: adjustmentType,
          amount: adjustmentAmount,
          currency: settings.currency,
          reason: rng.pick(['Sibling discount adjustment', 'Late registration fee correction', 'Transport route change', 'Administrative adjustment']),
          effectiveDate: dateOnly(addDays(issuedAt, rng.int(0, 40))),
          createdBy: school.adminUsers[2] ?? school.adminUsers[0],
          auditMeta: { source: 'seed' },
        });
      }

      const total = new Prisma.Decimal(inv.amount).plus(adjustment);
      const invoiceBalance = total.minus(netPaid);
      invoiceRow.totalAmount = total;
      invoiceRow.paidAmount = netPaid;
      invoiceRow.balanceAmount = invoiceBalance;
      invoiceRow.status = invoiceBalance.lte(0) ? FeeInvoiceStatus.Paid
        : netPaid.gt(0) ? FeeInvoiceStatus.Partial
          : overdue(dueDate) ? FeeInvoiceStatus.Overdue : FeeInvoiceStatus.Open;
      invoiceRow.isClosed = invoiceRow.status === FeeInvoiceStatus.Paid;
      for (const installment of invoiceInstallments) {
        const remaining = new Prisma.Decimal(installment.balance as Prisma.Decimal);
        const paid = new Prisma.Decimal(installment.paidAmount as Prisma.Decimal);
        installment.status = remaining.lte(0) ? FeeInstallmentStatus.Paid
          : paid.gt(0) ? FeeInstallmentStatus.Partial
            : overdue(new Date(installment.dueDate as Date)) ? FeeInstallmentStatus.Overdue : FeeInstallmentStatus.Open;
      }
      invoiceSerial++;
    }
  }

  await createManyChunked((data) => prisma.feeInvoices.createMany({ data }), invoiceRows, 1000);
  await createManyChunked((data) => prisma.feeInstallments.createMany({ data }), installmentRows, 1000);
  await createManyChunked((data) => prisma.feePayments.createMany({ data }), paymentRows, 1000);
  await createManyChunked((data) => prisma.feePaymentAllocations.createMany({ data }), allocationRows, 1000);
  await createManyChunked((data) => prisma.feeAdjustments.createMany({ data }), adjustmentRows, 800);
  await createManyChunked((data) => prisma.feePaymentReversals.createMany({ data }), reversalRows, 800);

  return { feeInvoices: invoiceRows.length, feePayments: paymentRows.length };
}

