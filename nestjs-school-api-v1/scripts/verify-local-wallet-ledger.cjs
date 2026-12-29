require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const url = new URL(process.env.DATABASE_URL || '');
if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(url.hostname) || url.pathname !== '/smart_school_system') throw Error('Expected the existing local development database');
const prisma = new PrismaClient();
async function main() {
  const rows = await prisma.$queryRaw`
    WITH movements AS (
      SELECT t.*, o."transactionType" AS original_type,
        CASE WHEN t."transactionType" = 'Credit' THEN t.amount
             WHEN t."transactionType" = 'Debit' THEN -t.amount
             WHEN o."transactionType" = 'Debit' THEN t.amount
             WHEN o."transactionType" = 'Credit' THEN -t.amount END AS delta
      FROM "walletTransactions" t LEFT JOIN "walletTransactions" o ON o._id=t."reversalOfTransactionId" AND o."schoolId"=t."schoolId" AND o."walletId"=t."walletId"
    ), liability AS (
      SELECT p."schoolId", p."walletId", sum(CASE WHEN p.direction='CREDIT' THEN p.amount ELSE -p.amount END) AS amount
      FROM ledger_postings p JOIN ledger_accounts a ON a._id=p."accountId" AND a."schoolId"=p."schoolId"
      JOIN ledger_journals j ON j._id=p."journalId" AND j."schoolId"=p."schoolId"
      WHERE a.code='2100' AND j.status IN ('POSTED','REVERSED') GROUP BY 1,2
    ), movement_sums AS (
      SELECT "schoolId", "walletId", sum(delta) AS amount FROM movements GROUP BY 1,2
    ), journal_lines AS (
      SELECT j._id, sum(CASE WHEN p.direction='DEBIT' THEN p.amount ELSE 0 END) AS debit,
        sum(CASE WHEN p.direction='CREDIT' THEN p.amount ELSE 0 END) AS credit,
        count(*) FILTER (WHERE p.currency<>t.currency OR p."walletId" IS DISTINCT FROM t."walletId") AS invalid_lines,
        sum(CASE WHEN a.code='2100' AND p."walletId"=t."walletId" THEN CASE WHEN p.direction='CREDIT' THEN p.amount ELSE -p.amount END ELSE 0 END) AS wallet_delta
      FROM ledger_journals j JOIN movements t ON t."ledgerJournalId"=j._id AND t."schoolId"=j."schoolId"
      LEFT JOIN ledger_postings p ON p."journalId"=j._id AND p."schoolId"=j."schoolId"
      LEFT JOIN ledger_accounts a ON a._id=p."accountId" AND a."schoolId"=p."schoolId" GROUP BY j._id
    )
    SELECT s._id AS school_id,
      (SELECT count(*)::int FROM "studentWallets" w WHERE w."schoolId"=s._id) AS wallets,
      (SELECT count(*)::int FROM movements t WHERE t."schoolId"=s._id) AS movements,
      (SELECT count(*)::int FROM "studentWallets" w LEFT JOIN movement_sums m ON m."schoolId"=w."schoolId" AND m."walletId"=w._id LEFT JOIN liability l ON l."schoolId"=w."schoolId" AND l."walletId"=w._id WHERE w."schoolId"=s._id AND (coalesce(w.balance,0)<>coalesce(m.amount,0) OR coalesce(w.balance,0)<>coalesce(l.amount,0))) AS balance_mismatches,
      (SELECT count(*)::int FROM movements t LEFT JOIN ledger_journals j ON j._id=t."ledgerJournalId" AND j."schoolId"=t."schoolId" AND j."sourceType"='WalletTransaction' AND j."sourceId"=t._id LEFT JOIN journal_lines x ON x._id=j._id WHERE t."schoolId"=s._id AND (t.delta IS NULL OR t."balanceBefore" IS NULL OR t."balanceAfter" IS NULL OR t."balanceAfter" - t."balanceBefore" <> t.delta OR j._id IS NULL OR j.status NOT IN ('POSTED','REVERSED') OR j.currency<>t.currency OR j."totalDebit"<>t.amount OR j."totalCredit"<>t.amount OR x.debit<>t.amount OR x.credit<>t.amount OR x.wallet_delta<>t.delta OR x.invalid_lines<>0 OR x._id IS NULL)) AS movement_mismatches,
      (SELECT count(*)::int FROM movements t JOIN "studentWallets" w ON w._id=t."walletId" WHERE t."schoolId"=s._id AND w."schoolId" IS DISTINCT FROM t."schoolId") AS tenant_mismatches,
      (SELECT count(*)::int FROM ledger_postings p LEFT JOIN "studentWallets" w ON w._id=p."walletId" AND w."schoolId"=p."schoolId" WHERE p."schoolId"=s._id AND p."walletId" IS NOT NULL AND w._id IS NULL) AS orphan_postings
    FROM schools s ORDER BY s._id`;
  console.log(JSON.stringify(rows, null, 2));
  const unassigned = await prisma.studentWallets.count({ where: { schoolId: null } });
  console.log(JSON.stringify({ unassignedWallets: unassigned }));
  if (unassigned || rows.some((row) => row.balance_mismatches || row.movement_mismatches || row.tenant_mismatches || row.orphan_postings)) process.exitCode = 1;
}
main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
