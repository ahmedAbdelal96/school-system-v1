const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const ts = require('typescript');

const file = path.resolve('src/lib/errors/classify.ts');
const compiled = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText;
const loaded = new Module(file, module);
loaded.filename = file;
loaded._compile(compiled, file);
const { classifyError } = loaded.exports;
const ar = require('../messages/ar/common.json').systemErrors;
const en = require('../messages/en/common.json').systemErrors;
const vm = require('node:vm');
const messagesFile = path.resolve('src/lib/errors/messages.ts');
const messagesModule = { exports: {} };
const messagesCode = ts.transpileModule(fs.readFileSync(messagesFile, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
}).outputText;
vm.runInNewContext(messagesCode, {
  exports: messagesModule.exports,
  require: (id) => {
    if (id === './classify') return loaded.exports;
    if (id.includes('/ar/')) return { systemErrors: ar };
    if (id.includes('/en/')) return { systemErrors: en };
    throw new Error(`Unexpected import: ${id}`);
  },
  window: { location: { pathname: '/en/admin' } },
});

const cases = [
  [{ code: 'CONNECTION_ERROR' }, 'general', 'connection'],
  [{ code: 'ERR_NETWORK' }, 'general', 'connection'],
  [{ code: 'ECONNABORTED' }, 'general', 'timeout'],
  [{ status: 401 }, 'login', 'invalidCredentials'],
  [{ response: { status: 401, data: { message: 'Account locked until tomorrow' } } }, 'login', 'accountUnavailable'],
  [{ response: { status: 401 } }, 'general', 'sessionExpired'],
  [{ response: { status: 403 } }, 'general', 'forbidden'],
  [{ status: 404 }, 'general', 'notFound'],
  [{ status: 409 }, 'general', 'conflict'],
  [{ status: 422 }, 'general', 'invalidInput'],
  [{ status: 429 }, 'general', 'rateLimited'],
  [{ status: 503 }, 'general', 'serviceUnavailable'],
  [{ status: 504 }, 'general', 'timeout'],
  [new Error('internal database error'), 'general', 'unexpected'],
];
for (const [input, context, expected] of cases) {
  assert.equal(classifyError(input, context), expected);
  assert.ok(ar[expected] && en[expected], `Missing translation for ${expected}`);
}
assert.deepEqual(Object.keys(ar).sort(), Object.keys(en).sort());
assert.equal(messagesModule.exports.browserErrorMessage({ code: 'ERR_NETWORK' }, { mutation: true }), en.outcomeUnknown);
assert.equal(messagesModule.exports.userErrorMessage(new Error('secret internal details'), 'ar'), ar.unexpected);
console.log(`Error classification and Arabic/English messages passed (${cases.length} cases).`);
