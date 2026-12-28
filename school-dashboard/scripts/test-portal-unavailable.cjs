const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const ts = require('typescript');
const { NextRequest } = require('next/server');

const filename = path.resolve('src/proxy.ts');
const originalLoad = Module._load;
let status = 'unavailable';
Module._load = function (request, parent, isMain) {
  if (request === 'next-intl/middleware') return { __esModule: true, default: () => () => new Response(null, { status: 200 }) };
  if (request === './i18n/routing') return { routing: { locales: ['ar', 'en'], defaultLocale: 'ar' } };
  if (request === './lib/auth/verified-portal-session') return {
    verifyPortalSession: async () => status === 'unavailable' ? { status } : { status: 'unauthenticated' },
    identityCookieMatches: () => true,
    portalAccess: () => 'allow',
  };
  return originalLoad.call(this, request, parent, isMain);
};
const loaded = new Module(filename, module);
loaded.filename = filename;
loaded.paths = module.paths;
loaded._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
}).outputText, filename);
Module._load = originalLoad;

async function main() {
  for (const locale of ['ar', 'en']) {
    const request = new NextRequest(`http://localhost:3000/${locale}/admin/attendance?page=2`, {
      headers: { cookie: 'school_access_token=test-token' },
    });
    const response = await loaded.exports.default(request);
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const rewrite = new URL(response.headers.get('x-middleware-rewrite'));
    assert.equal(rewrite.pathname, `/${locale}/service-unavailable`);
    assert.equal(rewrite.search, '?page=2');
    assert.equal(response.headers.get('set-cookie'), null);
  }
  status = 'unauthenticated';
  const invalid = await loaded.exports.default(new NextRequest('http://localhost:3000/ar/admin/attendance', {
    headers: { cookie: 'school_access_token=invalid' },
  }));
  assert.equal(invalid.status, 307);
  assert.match(invalid.headers.get('location'), /\/ar\/signin/);
  console.log('Portal outage rewrites and invalid-session handling passed in Arabic and English.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
