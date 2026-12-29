require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const target = new URL(process.env.DATABASE_URL || '');
if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(target.hostname) || target.pathname !== '/smart_school_system') {
  throw new Error('Expected the existing local smart_school_system database');
}
const prisma = new PrismaClient();
async function main() {
  const [summary] = await prisma.$queryRaw`
    WITH installment_totals AS (
      SELECT "invoiceId", sum(amount) AS gross FROM fee_installments GROUP BY "invoiceId"
    ), payment_totals AS (
      SELECT "invoiceId", sum(amount - "reversedAmount") AS paid FROM fee_payments GROUP BY "invoiceId"
    ), adjustment_totals AS (
      SELECT "invoiceId", sum(CASE WHEN type = 'Credit' THEN -amount ELSE amount END) AS adjustment FROM fee_adjustments GROUP BY "invoiceId"
    ), allocation_by_installment AS (
      SELECT "installmentId", sum(amount) AS allocated FROM fee_payment_allocations GROUP BY "installmentId"
    ), allocation_by_payment AS (
      SELECT "paymentId", sum(amount) AS allocated FROM fee_payment_allocations GROUP BY "paymentId"
    )
    SELECT
      (SELECT count(*)::int FROM fee_invoices) AS invoices,
      (SELECT count(*)::int FROM fee_invoices i LEFT JOIN installment_totals s ON s."invoiceId" = i._id LEFT JOIN payment_totals p ON p."invoiceId" = i._id LEFT JOIN adjustment_totals a ON a."invoiceId" = i._id
       WHERE s.gross IS NOT NULL AND (i."totalAmount" <> s.gross + coalesce(a.adjustment, 0) OR i."paidAmount" <> coalesce(p.paid, 0) OR i."balanceAmount" <> s.gross + coalesce(a.adjustment, 0) - coalesce(p.paid, 0))) AS invoice_mismatches,
      (SELECT count(*)::int FROM fee_installments s LEFT JOIN allocation_by_installment a ON a."installmentId" = s._id
       WHERE s."paidAmount" <> coalesce(a.allocated, 0) OR s.balance <> s.amount - coalesce(a.allocated, 0)) AS installment_mismatches,
      (SELECT count(*)::int FROM fee_payments p LEFT JOIN allocation_by_payment a ON a."paymentId" = p._id
       WHERE EXISTS (SELECT 1 FROM fee_installments s WHERE s."invoiceId" = p."invoiceId") AND p.amount - p."reversedAmount" <> coalesce(a.allocated, 0)) AS payment_allocation_mismatches,
      (SELECT count(*)::int FROM fee_invoices WHERE "balanceAmount" < 0) AS credit_balances,
      (SELECT count(*)::int FROM ledger_journals) AS ledger_journals
  `;
  console.log(JSON.stringify(summary));
  if (summary.invoice_mismatches || summary.installment_mismatches || summary.payment_allocation_mismatches) process.exitCode = 1;
}
main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
