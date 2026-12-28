const assert = require('node:assert/strict');

const origin = process.env.PORTAL_TEST_FRONTEND || 'http://localhost:3000';
const api = process.env.PORTAL_TEST_API || 'http://localhost:8000/api/v1';
const password = process.env.PORTAL_TEST_PASSWORD;
const schoolEmail = process.env.PORTAL_TEST_SCHOOL_EMAIL;
const platformEmail = process.env.PORTAL_TEST_PLATFORM_EMAIL;
if (!password || !schoolEmail || !platformEmail) {
  console.error('Set PORTAL_TEST_PASSWORD, PORTAL_TEST_SCHOOL_EMAIL and PORTAL_TEST_PLATFORM_EMAIL.');
  process.exit(2);
}

async function login(email) {
  const response = await fetch(`${api}/auth/login`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(response.status, 200, 'Fixture login failed');
  const body = await response.json();
  assert.ok(body.accessToken && body.user);
  return body;
}
async function frontend(path, token, roleCookie) {
  return fetch(`${origin}${path}`, {
    redirect: 'manual',
    headers: { cookie: `school_access_token=${token}; school_user_role=${roleCookie}` },
  });
}
async function backend(path, token) {
  return fetch(`${api}${path}`, { headers: { authorization: `Bearer ${token}` } });
}

async function main() {
  const school = await login(schoolEmail);
  const platform = await login(platformEmail);
  assert.ok(school.user.schoolId && school.user.roles.includes('Admin'));
  assert.equal(platform.user.schoolId, null);
  assert.ok(platform.user.roles.some((role) => ['Superadmin', 'ITSupport'].includes(role)));

  for (const path of ['/ar/super-admin/dashboard', '/en/super-admin/dashboard', '/ar/super-admin/schools']) {
    const denied = await frontend(path, school.accessToken, 'ITSupport');
    assert.equal(denied.status, 307, `School session was not redirected from ${path}`);
    assert.equal(new URL(denied.headers.get('location'), origin).pathname, path.startsWith('/en/') ? '/en/admin/dashboard' : '/ar/admin/dashboard');
  }
  const forged = await frontend('/ar/super-admin/dashboard', 'x.eyJyb2xlcyI6WyJTVXBlcmFkbWluIl19.x', 'Superadmin');
  assert.equal(forged.status, 307);
  assert.equal(new URL(forged.headers.get('location'), origin).pathname, '/ar/signin');
  const allowed = await frontend('/ar/super-admin/dashboard', platform.accessToken, 'Admin');
  assert.equal(allowed.status, 200, 'Verified platform operator must be able to enter');
  const wrongPortal = await frontend('/ar/admin/dashboard', platform.accessToken, 'Admin');
  assert.equal(wrongPortal.status, 307);
  assert.equal(new URL(wrongPortal.headers.get('location'), origin).pathname, '/ar/super-admin/dashboard');
  const staleIdentity = encodeURIComponent(JSON.stringify({
    id: school.user.id, role: 'Admin', tenant: { id: school.user.schoolId },
  }));
  const mismatch = await fetch(`${origin}/ar/super-admin/dashboard`, {
    redirect: 'manual',
    headers: { cookie: `school_access_token=${platform.accessToken}; school_user_role=Admin; school_user_data=${staleIdentity}` },
  });
  assert.equal(mismatch.status, 307);
  assert.equal(new URL(mismatch.headers.get('location'), origin).pathname, '/ar/signin');

  const schoolListResponse = await backend('/schools?limit=100', school.accessToken);
  assert.equal(schoolListResponse.status, 200);
  const ownSchools = await schoolListResponse.json();
  assert.ok(Array.isArray(ownSchools.data) && ownSchools.data.length === 1);
  assert.equal(ownSchools.data[0].id, school.user.schoolId);
  const platformListResponse = await backend('/schools?limit=100', platform.accessToken);
  assert.equal(platformListResponse.status, 200);
  const platformSchools = await platformListResponse.json();
  const other = platformSchools.data.find((entry) => entry.id !== school.user.schoolId);
  assert.ok(other, 'At least two seed schools are required for isolation testing');
  for (const suffix of ['', '/stats']) {
    const response = await backend(`/schools/${other.id}${suffix}`, school.accessToken);
    assert.equal(response.status, 403, `Other school ${suffix || 'details'} must be forbidden`);
  }
  console.log('Verified portal isolation, forged credentials, and cross-school API checks passed.');
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
