// One-time repair for the Egypt seed generator's pre-existing local projections.
// Run with --apply only against the explicitly verified development database.
require('dotenv').config();
const { PrismaClient, Prisma } = require('@prisma/client');
const { randomUUID } = require('node:crypto');

const target = new URL(process.env.DATABASE_URL || '');
if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(target.hostname) || target.pathname !== '/smart_school_system') {
  throw new Error('Refusing to run outside the existing local smart_school_system database');
}
const prisma = new PrismaClient();
const D = (value) => new Prisma.Decimal(value);
const isSeed = (value) => value && typeof value === 'object' && value.source === 'seed';
const status = (balance, paid, due) => {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const dueDay = new Date(due); dueDay.setHours(0, 0, 0, 0);
  return balance.lte(0) ? 'Paid' : paid.gt(0) ? 'Partial' : dueDay < today ? 'Overdue' : 'Open';
};

async function main() {
  if (await prisma.ledgerJournal.count()) throw new Error('Journal entries exist; automatic seed repair is not safe');
  const invoices = await prisma.feeInvoices.findMany({
    where: { OR: ['NURSERY-CAIRO-INV-', 'SCHOOL-GIZA-INV-', 'SCHOOL-ALEX-INV-'].map((prefix) => ({ invoiceNumber: { startsWith: prefix } })) },
    include: {
      installments: { orderBy: { sequenceNo: 'asc' } },
      payments: { orderBy: [{ paymentDate: 'asc' }, { id: 'asc' }], include: { reversals: true } },
      adjustments: true,
    },
  });
  const repairs = [];
  let skipped = 0;
  for (const invoice of invoices) {
    if (invoice.isVoided || invoice.financialIdentitySnapshot || invoice.installments.length !== 3 ||
      invoice.payments.some((payment) => !isSeed(payment.auditMeta) || payment.reversals.some((reversal) => !isSeed(reversal.auditMeta))) ||
      invoice.adjustments.some((adjustment) => !isSeed(adjustment.auditMeta))) { skipped++; continue; }
    const gross = invoice.installments.reduce((sum, item) => sum.plus(item.amount), D(0));
    const paid = invoice.payments.reduce((sum, item) => sum.plus(item.amount).minus(item.reversedAmount), D(0));
    const total = invoice.adjustments.reduce((sum, item) => item.type === 'Credit' ? sum.minus(item.amount) : sum.plus(item.amount), gross);
    if (paid.lt(0) || paid.gt(gross) || total.lt(0) || invoice.payments.some((p) => p.reversedAmount.gt(p.amount) ||
      !p.reversals.reduce((sum, reversal) => sum.plus(reversal.amount), D(0)).eq(p.reversedAmount))) { skipped++; continue; }
    const installments = invoice.installments.map((item) => ({ ...item, newPaid: D(0) }));
    const allocations = [];
    for (const payment of invoice.payments) {
      let remaining = D(payment.amount).minus(payment.reversedAmount);
      for (const installment of installments) {
        const amount = Prisma.Decimal.min(remaining, D(installment.amount).minus(installment.newPaid));
        if (amount.gt(0)) {
          allocations.push({ id: randomUUID(), schoolId: invoice.schoolId, paymentId: payment.id, installmentId: installment.id, amount });
          installment.newPaid = installment.newPaid.plus(amount);
          remaining = remaining.minus(amount);
        }
      }
      if (!remaining.eq(0)) throw new Error('Unable to allocate seed payment');
    }
    repairs.push({ invoice, installments, allocations, total, paid, balance: total.minus(paid) });
  }
  console.log(JSON.stringify({ database: 'localhost/smart_school_system', eligible: repairs.length, skipped, creditBalances: repairs.filter((r) => r.balance.lt(0)).length, mode: process.argv.includes('--apply') ? 'apply' : 'dry-run' }));
  if (!process.argv.includes('--apply')) return;
  for (const repair of repairs) {
    const { invoice, installments, allocations, total, paid, balance } = repair;
    await prisma.$transaction(async (tx) => {
      await tx.feePaymentAllocations.deleteMany({ where: { schoolId: invoice.schoolId, paymentId: { in: invoice.payments.map((p) => p.id) } } });
      if (allocations.length) await tx.feePaymentAllocations.createMany({ data: allocations });
      for (const item of installments) {
        const remaining = D(item.amount).minus(item.newPaid);
        await tx.feeInstallments.update({ where: { id: item.id }, data: { paidAmount: item.newPaid, balance: remaining, status: status(remaining, item.newPaid, item.dueDate) } });
      }
      const invoiceStatus = status(balance, paid, invoice.dueDate);
      await tx.feeInvoices.update({ where: { id: invoice.id }, data: { totalAmount: total, paidAmount: paid, balanceAmount: balance, status: invoiceStatus, isClosed: invoiceStatus === 'Paid' } });
    });
  }
  console.log(`Reconciled ${repairs.length} seed invoices`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
