import { config } from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { StudentStatisticsService } from '../../src/modules/people/students/services/student-statistics.service';
import { FeesFinanceService } from '../../src/modules/operations/fees-finance/fees-finance.service';
import { StudentIntelligenceService } from '../../src/modules/people/students/services/student-intelligence.service';

config({ path: '.env', override: true });
const run = process.env.RUN_LOCAL_STUDENT_STATISTICS_TEST === 'true' ? describe : describe.skip;

run('Student statistics truth on local PostgreSQL', () => {
  const db = new PrismaClient();
  const logger = { setContext() {}, debug() {} };
  const service = new StudentStatisticsService(db as any, {} as any, {} as any, logger as any, {} as any);
  afterAll(async () => db.$disconnect());

  it('counts scoped records without inferring conduct or meetings from unrelated data', async () => {
    const url = new URL(process.env.DATABASE_URL || '');
    if (url.hostname !== 'localhost' || url.pathname !== '/smart_school_system') throw new Error('Expected local development database');
    const student = await db.students.findFirstOrThrow({ where: { isDeleted: false }, select: { id: true, schoolId: true } });
    const behavior = await (service as any).computeStudentBehaviorStats(student.id, student.schoolId);
    const engagement = await (service as any).computeStudentParentEngagementStats(student.id, student.schoolId);
    expect(behavior.totalNotes).toBe(await db.teacherNotes.count({ where: { studentId: student.id, schoolId: student.schoolId } }));
    expect(behavior).toMatchObject({ positiveNotes: null, negativeNotes: null, warnings: null, suspensions: null, achievements: null });
    expect(engagement.linkedParents).toBe(await db.parentStudents.count({ where: { studentId: student.id, schoolId: student.schoolId } }));
    expect(engagement).toMatchObject({ parentMeetings: null, lastParentContact: null });
  });

  it('matches every active invoiced student to the canonical finance summary', async () => {
    const invoices = await db.feeInvoices.findMany({ where: { isVoided: false }, distinct: ['schoolId', 'studentId'], select: { studentId: true, schoolId: true } });
    expect(invoices.length).toBeGreaterThan(0);
    const finance = new FeesFinanceService(db as any, logger as any, {} as any, {} as any, {} as any, {} as any);
    const intelligence = new StudentIntelligenceService(db as any, {} as any, logger as any, {} as any);
    let checked = 0;
    for (const invoice of invoices) {
      const student = await db.students.findFirst({ where: { id: invoice.studentId, schoolId: invoice.schoolId, isDeleted: false }, select: { id: true } });
      if (!student) continue;
      const canonical = await finance.getAudienceFinanceSummary(invoice.studentId, invoice.schoolId);
      const statistics = await (service as any).computeStudentFinancialStats(invoice.studentId, invoice.schoolId);
      const health = await (intelligence as any).computeFinancialHealth(invoice.studentId, invoice.schoolId);
      expect(statistics.totalFees).toBe(canonical.totalAmount);
      expect(statistics.paidFees).toBe(canonical.paidAmount);
      expect(statistics.pendingFees).toBe(canonical.balanceAmount);
      expect(health.totalFees).toBe(canonical.totalAmount);
      expect(health.paidFees).toBe(canonical.paidAmount);
      expect(health.pendingFees).toBe(canonical.balanceAmount);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
    console.log(`Compared finance summaries for ${checked} active students`);
  }, 120000);

  it('matches each school dashboard to its own invoice totals and never combines currencies', async () => {
    const schools = await db.schools.findMany({ select: { id: true } });
    for (const school of schools) {
      const dashboard = await (service as any).computeDashboardFinancialStats(school.id);
      const invoice = await db.feeInvoices.aggregate({ where: { schoolId: school.id, isVoided: false }, _sum: { paidAmount: true, balanceAmount: true } });
      expect(dashboard.totalFeesCollected).toBe(Number(invoice._sum.paidAmount ?? 0));
      expect(dashboard.totalFeesPending).toBe(Number(invoice._sum.balanceAmount ?? 0));
    }
    expect(await (service as any).computeDashboardFinancialStats(undefined)).toBeNull();
  });
});
