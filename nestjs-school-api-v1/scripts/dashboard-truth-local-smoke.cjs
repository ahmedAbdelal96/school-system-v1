// Run against the existing local seed environment. Never put credentials in this file.
const assert = require('node:assert/strict');
const { PrismaClient } = require('@prisma/client');

const base = process.env.DASHBOARD_SMOKE_URL || 'http://localhost:8001/api/v1';
const password = process.env.DASHBOARD_SMOKE_PASSWORD;
if (!password) throw new Error('Set DASHBOARD_SMOKE_PASSWORD to the local seed password');

async function login(email) {
  const response = await fetch(`${base}/auth/login`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(response.status, 200, `Login failed for ${email}`);
  const body = await response.json();
  const payload = body.data || body;
  assert.ok(payload.accessToken, 'Missing access token');
  return payload.accessToken;
}

async function get(path, token) {
  const response = await fetch(`${base}${path}`, { headers: { authorization: `Bearer ${token}` } });
  const body = await response.json();
  return { response, data: body.data || body };
}

async function main() {
  const prisma = new PrismaClient();
  try {
    const admin = await login(process.env.DASHBOARD_SMOKE_ADMIN || 'admin.school-giza@mostaqbal.edu.eg');
    const teacher = await login(process.env.DASHBOARD_SMOKE_TEACHER || 'teacher.1@nilebuds.edu.eg');
    for (const path of ['/dashboard/executive', '/dashboard/intelligence']) {
      assert.equal((await get(path, teacher)).response.status, 403, `Teacher must be denied ${path}`);
    }
    console.log('PASS: teacher denied both executive endpoints');
    const executiveResult = await get('/dashboard/executive', admin);
    const intelligenceResult = await get('/dashboard/intelligence', admin);
    assert.equal(executiveResult.response.status, 200, 'Admin executive request failed');
    assert.equal(intelligenceResult.response.status, 200, 'Admin intelligence request failed');
    const executive = executiveResult.data;
    const intelligence = intelligenceResult.data;
    const schoolId = executive.schoolHeader.schoolId;
    const [invoiceTotals] = await prisma.$queryRaw`
      SELECT COALESCE(SUM("balanceAmount"), 0) AS outstanding
      FROM "fee_invoices" WHERE "schoolId" = ${schoolId}::uuid AND "isVoided" = false`;
    assert.equal(executive.kpis.finance.outstandingBalance, Number(invoiceTotals.outstanding));
    assert.equal(executive.financialIntelligence.dayCloseStatus, null);
    console.log('PASS: displayed outstanding agrees with stored invoice balances; reconciliation is unavailable');
    const [gradeAverage] = await prisma.$queryRaw`
      SELECT AVG(100 * "score" / "maxScore") AS average
      FROM "grades" WHERE "schoolId" = ${schoolId}::uuid AND "isDeleted" = false
        AND "score" IS NOT NULL AND "maxScore" > 0`;
    const expectedGrade = gradeAverage.average === null ? null : Number(Number(gradeAverage.average).toFixed(1));
    assert.equal(executive.kpis.academic.averageGrade, expectedGrade);
    console.log('PASS: average grade uses each recorded result as a proportion of its maximum');
    const rate = executive.kpis.attendance.todayAttendanceRate;
    assert.equal(intelligence.dailyBrief.attendance.metric, rate === null ? '—' : `${rate}%`);
    console.log('PASS: attendance agrees across executive and intelligence APIs');
    const year = await prisma.academicYears.findFirst({
      where: { schoolId, name: executive.schoolHeader.academicYearName, status: 'active', deletedAt: null },
      select: { id: true },
    });
    if (year) {
      const pending = await prisma.studentAcademicYears.count({ where: {
        schoolId, academicYearId: year.id, placementStatus: 'pending', classId: null, students: { isDeleted: false },
      } });
      assert.equal(executive.kpis.students.pendingPlacement, pending);
      const alert = intelligence.risks.find((item) => item.id === 'risk-ops-unplaced-students');
      assert.equal(Boolean(alert), pending > 0);
      if (alert) assert.ok(alert.title.startsWith(`${pending} `));
      console.log('PASS: pending placement agrees with the current-year database and intelligence alert');
    } else {
      assert.equal(executive.kpis.students.pendingPlacement, null);
      console.log('PASS: pending placement unavailable without a current academic year');
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
