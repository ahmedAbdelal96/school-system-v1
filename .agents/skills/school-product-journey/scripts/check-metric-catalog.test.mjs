import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validateCatalog } from './check-metric-catalog.mjs';

const examplePath = fileURLToPath(new URL('../assets/metric-catalog.example.json', import.meta.url));
const script = fileURLToPath(new URL('./check-metric-catalog.mjs', import.meta.url));

test('draft can explicitly state unknown facts; verified cannot', async () => {
  const draft = JSON.parse(await readFile(examplePath, 'utf8'));
  assert.deepEqual(validateCatalog(draft), []);
  const verified = structuredClone(draft);
  verified.metrics[0].status = 'verified';
  assert.ok(validateCatalog(verified).some((error) => error.includes('owner cannot be UNKNOWN')));
  assert.ok(validateCatalog(verified).some((error) => error.includes('consumers cannot include UNKNOWN')));
});

test('rejects duplicates, missing data, malformed schema and empty consumers', async () => {
  const catalog = JSON.parse(await readFile(examplePath, 'utf8'));
  catalog.metrics.push({ ...catalog.metrics[0], owner: '', consumers: [] });
  const errors = validateCatalog(catalog);
  assert.ok(errors.some((e) => e.includes('id must be unique')));
  assert.ok(errors.some((e) => e.includes('owner must be a nonempty string')));
  assert.ok(errors.some((e) => e.includes('consumers must be')));
  assert.ok(validateCatalog({ version: 2, metrics: null }).length >= 2);
});

test('CLI distinguishes valid catalog and missing files', () => {
  const run = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
  assert.equal(run(examplePath).status, 0);
  assert.equal(run(`${examplePath}.missing`).status, 2);
  assert.equal(run().status, 2);
});
