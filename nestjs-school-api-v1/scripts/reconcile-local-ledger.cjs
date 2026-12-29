require('dotenv').config();
require('ts-node/register/transpile-only');
require('tsconfig-paths/register');
const { PrismaClient } = require('@prisma/client');
const { LedgerService } = require('../src/modules/operations/ledger/ledger.service');
const url = new URL(process.env.DATABASE_URL || '');
if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(url.hostname) || url.pathname !== '/smart_school_system') throw Error('Expected the existing local development database');
const prisma = new PrismaClient();
const service = new LedgerService(prisma);
async function main() {
  const settings = await prisma.schoolSettings.findMany({ select: { schoolId: true, currency: true } });
  for (const { schoolId, currency } of settings) {
    if (!currency) throw Error('School currency missing');
    await service.seedDefaultAccountsForSchool(schoolId);
    for (const [key, code] of [['STUDENT_RECEIVABLE','1400'],['TUITION_REVENUE','3100'],['CASH','1100'],['BANK','1200'],['PAYMENT_CLEARING','1300'],['DISCOUNTS_WAIVERS','4100'],['OPENING_BALANCE_EQUITY','6100']]) {
      const existing = await prisma.financeAccountMappings.findFirst({ where: { schoolId, mappingKey: key, isActive: true } });
      if (existing) continue;
      const account = await prisma.ledgerAccount.findFirstOrThrow({ where: { schoolId, code, isActive: true } });
      await service.upsertAccountMapping(schoolId, key, account.id);
    }
    const invoices = await prisma.feeInvoices.findMany({ where: { schoolId }, select: { id: true }, orderBy: { id: 'asc' } });
    let processed = 0;
    for (const invoice of invoices) {
      const result = await service.applyBackfill(schoolId, undefined, { invoiceId: invoice.id, dateFrom: '2000-01-01', dateTo: '2100-12-31', dryRunFirst: false, maxRecords: 1000 });
      if (result.failedCount || result.results.some((row) => row.status !== 'CREATED' && row.status !== 'SKIPPED_ALREADY_JOURNALED')) {
        console.error(JSON.stringify({ schoolId, invoiceId: invoice.id, result }));
        throw Error('Backfill did not complete; inspect the reported source events');
      }
      if (++processed % 100 === 0) console.log(JSON.stringify({ schoolId, processed, total: invoices.length }));
    }
    console.log(JSON.stringify({ schoolId, currency, processed }));
  }
}
main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
