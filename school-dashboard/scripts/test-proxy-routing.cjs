const assert = require('node:assert/strict');

async function main() {
  const origin = process.env.LOGIN_TEST_ORIGIN || 'http://localhost:3000';
  const forgedToken = `x.${Buffer.from(JSON.stringify({ roles: ['ITSupport'] })).toString('base64url')}.x`;
  for (const route of ['/ar/super-admin/dashboard', '/en/super-admin/schools', '/ar/admin/dashboard']) {
    const response = await fetch(`${origin}${route}`, {
      redirect: 'manual',
      headers: { cookie: `school_access_token=${forgedToken}; school_user_role=ITSupport` },
      signal: AbortSignal.timeout(30000),
    });
    assert.equal(response.status, 307, `${route} must reject forged credentials`);
    assert.match(new URL(response.headers.get('location'), origin).pathname, /^\/(ar|en)\/signin$/);
  }
  console.log('Proxy rejected forged credentials for both administrative portals.');
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
