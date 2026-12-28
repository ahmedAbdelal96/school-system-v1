const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const ts = require('typescript');

const filename = path.resolve('src/lib/auth/redirect.ts');
const loaded = new Module(filename, module);
loaded.filename = filename;
loaded._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText, filename);
const { resolveLoginRedirect } = loaded.exports;
const cases = [
  [null, '/ar/dashboard'], ['/', '/ar/dashboard'], ['%2F', '/ar/dashboard'],
  ['/ar', '/ar/dashboard'], ['/en/', '/ar/dashboard'],
  ['/ar/teacher/grades?year=1', '/ar/teacher/grades?year=1'],
  ['%2Far%2Fteacher%2Fgrades', '/ar/teacher/grades'],
  ['https://evil.example', '/ar/dashboard'], ['//evil.example', '/ar/dashboard'],
  ['%2F%2Fevil.example', '/ar/dashboard'], ['/%2Fevil.example', '/ar/dashboard'],
  ['/\\evil.example', '/ar/dashboard'], ['/%5cevil.example', '/ar/dashboard'],
  ['/ar/%2e%2e//evil.example', '/ar/dashboard'],
  ['/ar/signin', '/ar/dashboard'], ['%2F%ZZ', '/ar/dashboard'],
];
for (const [value, expected] of cases) assert.equal(resolveLoginRedirect(value, 'ar'), expected, String(value));
console.log(`Login redirect validation passed (${cases.length} cases).`);
