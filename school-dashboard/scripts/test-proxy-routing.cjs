const assert = require('node:assert/strict');

async function main() {
  const origin = process.env.LOGIN_TEST_ORIGIN || 'http://localhost:3000';
  // Synthetic payloads only test routing decisions, not token verification.
  const token = (role) => `x.${Buffer.from(JSON.stringify({ roles: [role] })).toString('base64url')}.x`;
  const cases = [
    ['Admin', 'ITSupport', '/ar', '/ar/admin/dashboard'],
    ['ITSupport', 'Admin', '/ar', '/ar/super-admin/dashboard'],
    ['Admin', 'Admin', '/ar/super-admin/dashboard', '/ar/admin/dashboard'],
    ['ITSupport', 'ITSupport', '/ar/admin/dashboard', '/ar/super-admin/dashboard'],
    ['Teacher', 'Teacher', '/en', '/en/teacher/homework'],
    ['Staff', 'Staff', '/ar/dashboard', '/ar/profile'],
  ];
  for (const [role, cookieRole, route, target] of cases) {
    const response = await fetch(`${origin}${route}`, {
      redirect: 'manual',
      headers: { cookie: `school_access_token=${token(role)}; school_user_role=${cookieRole}` },
      signal: AbortSignal.timeout(30000),
    });
    assert.equal(response.status, 307, route);
    assert.equal(new URL(response.headers.get('location'), origin).pathname, target);
  }
  console.log(`Proxy role routing passed (${cases.length} cases).`);
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
