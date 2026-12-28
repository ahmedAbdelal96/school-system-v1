import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { findPhrases } from './audit-language.mjs';

test('flags a known candidate without claiming all other language is natural', async () => {
  const phrases = JSON.parse(await readFile(new URL('../assets/language-review-phrases.json', import.meta.url), 'utf8'));
  const hits = findPhrases('نص أول\nتقديم الإدخال', phrases);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].line, 2);
  assert.equal(hits[0].phrase, 'تقديم الإدخال');
  assert.deepEqual(findPhrases('تسجيل الطالب', phrases), []);
});

test('CLI handles explicit files and missing input safely', () => {
  const script = fileURLToPath(new URL('./audit-language.mjs', import.meta.url));
  const run = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
  assert.equal(run().status, 2);
  assert.equal(run('missing-language-fixture.json').status, 2);
  assert.equal(run(fileURLToPath(new URL('../assets/language-review-phrases.json', import.meta.url))).status, 0);
});
