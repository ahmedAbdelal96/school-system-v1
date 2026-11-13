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
      currency: 'EGP',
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

      invoiceRows.push({
        id: invoiceId,
        schoolId: school.schoolId,
        studentId: student.studentId,
        academicYearId: school.activeYearId,
        structureId: null,
        invoiceNumber: `${school.plan.key.toUpperCase()}-INV-${invoiceSerial.toString().padStart(7, '0')}`,
        title: inv.title,
        totalAmount: inv.amount,
        paidAmount,
        balanceAmount: balance,
        status: invoiceStatus,
        issueDate: dateOnly(issuedAt),
        dueDate: dateOnly(dueDate),
        isClosed: invoiceStatus === FeeInvoiceStatus.Paid,
        isLocked: rng.chance(0.08),
        isVoided: false,
        createdBy: school.adminUsers[0],
      });

      const installmentAmount = Number((inv.amount / 3).toFixed(2));
      let remainingPaid = paidAmount;
      const installmentIds: string[] = [];
      for (let seq = 1; seq <= 3; seq++) {
        const installmentId = randomUUID();
        installmentIds.push(installmentId);
        const amount = seq === 3 ? Number((inv.amount - installmentAmount * 2).toFixed(2)) : installmentAmount;
        const paidForInstallment = Number(Math.min(amount, remainingPaid).toFixed(2));
        remainingPaid = Number((remainingPaid - paidForInstallment).toFixed(2));
        const status =
          paidForInstallment >= amount
            ? FeeInstallmentStatus.Paid
            : paidForInstallment > 0
              ? FeeInstallmentStatus.Partial
              : dueDate < new Date() && invoiceStatus !== FeeInvoiceStatus.Open
                ? FeeInstallmentStatus.Overdue
                : FeeInstallmentStatus.Open;
        installmentRows.push({
          id: installmentId,
          schoolId: school.schoolId,
          invoiceId,
          sequenceNo: seq,
          amount,
          paidAmount: paidForInstallment,
          balance: Number((amount - paidForInstallment).toFixed(2)),
          dueDate: dateOnly(addDays(dueDate, (seq - 1) * 30)),
          status,
        });
      }

      if (paidAmount > 0) {
        let remainingToAllocate = paidAmount;
        const paymentCount = paidAmount > inv.amount * 0.65 ? 2 : 1;
        for (let p = 0; p < paymentCount; p++) {
          const paymentId = randomUUID();
          const paymentAmount = p === paymentCount - 1 ? remainingToAllocate : Number((remainingToAllocate * rng.int(35, 70)) / 100);
          remainingToAllocate = Number((remainingToAllocate - paymentAmount).toFixed(2));
          const reversalAmount = rng.chance(0.03) ? Number((paymentAmount * rng.int(10, 40)) / 100) : 0;
          paymentRows.push({
            id: paymentId,
            schoolId: school.schoolId,
            invoiceId,
            studentId: student.studentId,
            paymentDate: addDays(issuedAt, rng.int(3, 85)),
            receiptNumber: `${school.plan.key.toUpperCase()}-RCPT-${receiptSerial.toString().padStart(8, '0')}`,
            amount: paymentAmount,
            reversedAmount: reversalAmount,
            method: rng.pick([PaymentMethod.Cash, PaymentMethod.Card, PaymentMethod.BankTransfer]),
            referenceNo: `REF-${school.plan.key.toUpperCase()}-${receiptSerial}`,
            note: 'Seeded payment posting',
            idempotencyKey: `idem-${school.plan.key}-${invoiceSerial}-${p + 1}`,
            receivedByUserId: school.adminUsers[2] ?? school.adminUsers[0],
            reversedAt: reversalAmount > 0 ? addDays(new Date(), -rng.int(0, 20)) : null,
            auditMeta: { source: 'seed' },
          });
          let remainingPayment = paymentAmount;
          for (const installmentId of installmentIds) {
            if (remainingPayment <= 0) break;
            const alloc = Number(Math.min(remainingPayment, installmentAmount).toFixed(2));
            if (alloc <= 0) continue;
            allocationRows.push({ id: randomUUID(), schoolId: school.schoolId, paymentId, installmentId, amount: alloc });
            remainingPayment = Number((remainingPayment - alloc).toFixed(2));
          }
          if (reversalAmount > 0) {
            reversalRows.push({
              id: randomUUID(),
              schoolId: school.schoolId,
              paymentId,
              invoiceId,
              studentId: student.studentId,
              amount: reversalAmount,
              reason: 'Seeded correction case',
              reversedBy: school.adminUsers[2] ?? school.adminUsers[0],
              auditMeta: { source: 'seed', scenario: 'refund' },
            });
          }
          receiptSerial++;
        }
      }

      if (rng.chance(0.09)) {
        adjustmentRows.push({
          id: randomUUID(),
          schoolId: school.schoolId,
          invoiceId,
          studentId: student.studentId,
          type: rng.chance(0.7) ? FeeAdjustmentType.Credit : FeeAdjustmentType.Debit,
          amount: rng.int(100, 650),
          reason: rng.pick(['Sibling discount adjustment', 'Late registration fee correction', 'Transport route change', 'Administrative adjustment']),
          effectiveDate: dateOnly(addDays(issuedAt, rng.int(0, 40))),
          createdBy: school.adminUsers[2] ?? school.adminUsers[0],
          auditMeta: { source: 'seed' },
        });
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

