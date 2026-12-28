// Read-only authorization checks against the current local seed environment.
const assert = require('node:assert/strict');
const { PrismaClient } = require('@prisma/client');
const base = process.env.FINANCE_SMOKE_URL || 'http://localhost:8001/api/v1';
const password = process.env.FINANCE_SMOKE_PASSWORD;
if (!password) throw new Error('Set FINANCE_SMOKE_PASSWORD to the local seed password');

async function login(email) {
  const response = await fetch(`${base}/auth/login`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }),
  });
  assert.equal(response.status, 200, 'Seed login failed');
  const body = await response.json();
  const data = body.data || body;
  assert.ok(data.accessToken && data.user?.schoolId, 'Login lacks school context');
  return data;
}

async function status(path, token) {
  const response = await fetch(`${base}${path}`, { headers: token ? { authorization: `Bearer ${token}` } : {} });
  return response.status;
}

async function postStatus(path, token, body) {
  const response = await fetch(`${base}${path}`, {
    method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  return response.status;
}

async function main() {
  const prisma = new PrismaClient();
  try {
    const admin = await login(process.env.FINANCE_SMOKE_ADMIN || 'admin.school-giza@mostaqbal.edu.eg');
    const teacher = await login(process.env.FINANCE_SMOKE_TEACHER || 'teacher.1@nilebuds.edu.eg');
    const parent = await login(process.env.FINANCE_SMOKE_PARENT || 'parent.1@nilebuds.edu.eg');
    const student = await prisma.students.findFirst({ where: { schoolId: admin.user.schoolId, isDeleted: false }, select: { id: true } });
    assert.ok(student, 'No seeded student found');
    const paths = [
      '/dashboard/omnibox?q=student', '/intelligence/actions', '/intelligence/interventions/outcomes',
      '/intelligence/interventions/effectiveness', '/intelligence/interventions/learning-dataset',
      `/ledger/students/${student.id}/statement`,
    ];
    for (const path of paths) {
      assert.equal(await status(path, undefined), 401, `Anonymous access not denied for ${path}`);
      assert.equal(await status(path, teacher.accessToken), 403, `Teacher access not denied for ${path}`);
      assert.equal(await status(path, parent.accessToken), 403, `Parent access not denied for ${path}`);
      assert.equal(await status(path, admin.accessToken), 200, `Admin access failed for ${path}`);
    }
    console.log(`PASS: anonymous, teacher and parent denied; seeded admin allowed on ${paths.length} sensitive reads`);
    for (const [path, body] of [
      ['/intelligence/actions/nonexistent/complete', { resolutionNotes: 'fixture' }],
      ['/intelligence/actions/nonexistent/assign', { assignedToUserId: student.id }],
      ['/intelligence/actions/nonexistent/escalate', { escalationReason: 'fixture' }],
    ]) {
      assert.equal(await postStatus(path, undefined, body), 401, `Anonymous mutation not denied for ${path}`);
      assert.equal(await postStatus(path, teacher.accessToken, body), 403, `Teacher mutation not denied for ${path}`);
      assert.equal(await postStatus(path, parent.accessToken, body), 403, `Parent mutation not denied for ${path}`);
    }
    console.log('PASS: anonymous, teacher and parent denied intervention mutations');
  } finally {
    await prisma.$disconnect();
  }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
