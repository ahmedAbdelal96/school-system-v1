require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const url = new URL(process.env.DATABASE_URL || '');
if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(url.hostname) || url.pathname !== '/smart_school_system') throw Error('Expected the existing local development database');
const prisma = new PrismaClient();
async function main() {
  const result = await prisma.$queryRaw`
    WITH billing AS (
      SELECT "schoolId", "studentId", sum("balanceAmount") AS balance FROM fee_invoices WHERE NOT "isVoided" GROUP BY 1,2
    ), ledger AS (
      SELECT p."schoolId", p."studentId", sum(CASE WHEN p.direction = 'DEBIT' THEN p.amount ELSE -p.amount END) AS balance
      FROM ledger_postings p JOIN ledger_accounts a ON a._id = p."accountId" JOIN ledger_journals j ON j._id = p."journalId"
      WHERE a.type = 'RECEIVABLE' AND j.status IN ('POSTED','REVERSED') AND p."studentId" IS NOT NULL GROUP BY 1,2
    ), journals AS (
      SELECT j._id, j."schoolId", j."totalDebit", j."totalCredit", coalesce(sum(CASE WHEN p.direction = 'DEBIT' THEN p.amount ELSE 0 END),0) AS debit,
      coalesce(sum(CASE WHEN p.direction = 'CREDIT' THEN p.amount ELSE 0 END),0) AS credit
      FROM ledger_journals j LEFT JOIN ledger_postings p ON p."journalId" = j._id GROUP BY j._id
    )
    SELECT s._id AS school_id,
      (SELECT count(*)::int FROM billing b FULL JOIN ledger l USING ("schoolId","studentId") WHERE coalesce(b."schoolId",l."schoolId") = s._id AND coalesce(b.balance,0) <> coalesce(l.balance,0)) AS student_balance_mismatches,
      (SELECT count(*)::int FROM journals j WHERE j."schoolId" = s._id AND (j.debit <> j.credit OR j.debit <> j."totalDebit" OR j.credit <> j."totalCredit")) AS unbalanced_journals,
      (SELECT count(*)::int FROM fee_invoices i WHERE i."schoolId"=s._id AND NOT EXISTS (SELECT 1 FROM ledger_journals j WHERE j."schoolId"=s._id AND j."sourceType"='FeeInvoice' AND j."sourceId"=i._id AND j."sourceEventType"='CREATED')) AS missing_invoices,
      (SELECT count(*)::int FROM fee_payments p WHERE p."schoolId"=s._id AND NOT EXISTS (SELECT 1 FROM ledger_journals j WHERE j."schoolId"=s._id AND j."sourceType"='FeePayment' AND j."sourceId"=p._id)) AS missing_payments,
      (SELECT count(*)::int FROM fee_adjustments a WHERE a."schoolId"=s._id AND NOT EXISTS (SELECT 1 FROM ledger_journals j WHERE j."schoolId"=s._id AND j."sourceType"='FeeAdjustment' AND j."sourceId"=a._id)) AS missing_adjustments,
      (SELECT count(*)::int FROM fee_payment_reversals r WHERE r."schoolId"=s._id AND NOT EXISTS (SELECT 1 FROM ledger_journals j WHERE j."schoolId"=s._id AND j."sourceType"='FeePaymentReversal' AND j."sourceId"=r._id)) AS missing_reversals
    FROM schools s`;
  console.log(JSON.stringify(result));
  const eventMismatches = await prisma.$queryRaw`
    WITH events AS (
      SELECT 'FeeInvoice' AS kind, i._id AS id, i."schoolId", i."totalAmount" - coalesce(sum(CASE WHEN a.type = 'Credit' THEN -a.amount ELSE a.amount END),0) AS amount, i.currency
      FROM fee_invoices i LEFT JOIN fee_adjustments a ON a."invoiceId"=i._id AND a."schoolId"=i."schoolId" GROUP BY i._id
      UNION ALL SELECT 'FeePayment', _id, "schoolId", amount, currency FROM fee_payments
      UNION ALL SELECT 'FeeAdjustment', _id, "schoolId", amount, currency FROM fee_adjustments
      UNION ALL SELECT 'FeePaymentReversal', _id, "schoolId", amount, currency FROM fee_payment_reversals
    ) SELECT count(*)::int AS mismatches FROM events e LEFT JOIN ledger_journals j
      ON j."schoolId"=e."schoolId" AND j."sourceType"=e.kind AND j."sourceId"=e.id
      WHERE j._id IS NULL OR j."totalDebit" <> e.amount OR j."totalCredit" <> e.amount OR j.currency <> e.currency`;
  console.log(JSON.stringify({ eventMismatches: eventMismatches[0].mismatches }));
  if (eventMismatches[0].mismatches) process.exitCode = 1;
  if (result.some((s) => s.student_balance_mismatches || s.unbalanced_journals || s.missing_invoices || s.missing_payments || s.missing_adjustments || s.missing_reversals)) process.exitCode = 1;
}
main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
