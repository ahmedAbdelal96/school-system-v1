const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const ts = require('typescript');

const filename = path.resolve('src/lib/auth/verified-portal-session.ts');
const loaded = new Module(filename, module);
loaded.filename = filename;
loaded._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText, filename);
const { verifyPortalSession, identityCookieMatches, portalAccess } = loaded.exports;

async function main() {
  let seen;
  const response = (status, body) => async (url, options) => {
    seen = { url, options };
    return { status, ok: status >= 200 && status < 300, json: async () => body };
  };
  const platform = await verifyPortalSession('test-token', response(200, { user: { sub: 'platform', roles: ['ITSupport'], schoolId: null } }));
  assert.deepEqual(platform, { status: 'authenticated', user: { sub: 'platform', roles: ['ITSupport'], schoolId: null } });
  assert.equal(seen.options.headers.Authorization, 'Bearer test-token');
  assert.equal(seen.options.cache, 'no-store');
  assert.deepEqual(await verifyPortalSession('x', response(200, { data: { user: { sub: 'admin', roles: ['Admin'], schoolId: 'school-a' } } })),
    { status: 'authenticated', user: { sub: 'admin', roles: ['Admin'], schoolId: 'school-a' } });
  assert.equal((await verifyPortalSession('x', response(401))).status, 'unauthenticated');
  assert.equal((await verifyPortalSession('x', response(403))).status, 'forbidden');
  assert.equal((await verifyPortalSession('x', response(500))).status, 'unavailable');
  assert.equal((await verifyPortalSession('x', response(200, { user: { roles: ['Superadmin'] } }))).status, 'unavailable');
  assert.equal((await verifyPortalSession('x', async () => { throw new Error('offline'); })).status, 'unavailable');
  const verifiedSchool = { sub: 'admin', roles: ['Admin'], schoolId: 'school-a' };
  assert.equal(identityCookieMatches(undefined, verifiedSchool), true);
  assert.equal(identityCookieMatches(JSON.stringify({ id: 'admin', role: 'Admin', tenant: { id: 'school-a' } }), verifiedSchool), true);
  assert.equal(identityCookieMatches(JSON.stringify({ id: 'other', role: 'Admin' }), verifiedSchool), false);
  assert.equal(identityCookieMatches(JSON.stringify({ id: 'admin', role: 'ITSupport' }), verifiedSchool), false);
  assert.equal(identityCookieMatches(JSON.stringify({ id: 'admin', role: 'Admin', tenant: { id: 'school-b' } }), verifiedSchool), false);
  assert.equal(identityCookieMatches('invalid-json', verifiedSchool), false);
  assert.equal(portalAccess(verifiedSchool, 'platform'), 'school');
  assert.equal(portalAccess(verifiedSchool, 'school'), 'allow');
  assert.equal(portalAccess({ sub: 'p', roles: ['ITSupport'], schoolId: null }, 'platform'), 'allow');
  assert.equal(portalAccess({ sub: 'p', roles: ['ITSupport'], schoolId: null }, 'school'), 'platform');
  assert.equal(portalAccess({ sub: 'p', roles: ['ITSupport'], schoolId: 'school-a' }, 'platform'), 'forbidden');
  assert.equal(portalAccess({ sub: 'p', roles: ['Admin'], schoolId: null }, 'school'), 'forbidden');
  console.log('Verified session handling passed, including unavailable and invalid responses.');
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
