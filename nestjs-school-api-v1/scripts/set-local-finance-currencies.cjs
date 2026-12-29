require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const url = new URL(process.env.DATABASE_URL || '');
if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(url.hostname) || url.pathname !== '/smart_school_system') throw new Error('Expected the existing local development database');
const prisma = new PrismaClient();
async function main() {
  const settings = await prisma.schoolSettings.findMany({ select: { schoolId: true, currency: true } });
  for (const { schoolId, currency } of settings) {
    if (!currency) throw new Error('School currency is missing');
    const result = await prisma.$transaction(async (tx) => {
      const counts = {};
      for (const model of ['feeInvoices', 'feePayments', 'feeAdjustments', 'feePaymentAllocations', 'feePaymentReversals']) {
        counts[model] = (await tx[model].updateMany({ where: { schoolId, currency: null }, data: { currency } })).count;
      }
      return counts;
    });
    console.log(JSON.stringify({ schoolId, currency, updated: result }));
  }
}
main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
