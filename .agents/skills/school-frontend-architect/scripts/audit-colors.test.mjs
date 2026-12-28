import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { auditText } from './audit-colors.mjs';

test('reports literal, arbitrary, and palette colors with source locations', () => {
  const findings = auditText('className="bg-surface-primary text-text-primary"\nclassName="dark:bg-rose-50 text-[#abcdef]"\ncolor: rgb(1, 2, 3)');
  assert.equal(findings.some((f) => f.line === 1), false);
  assert.ok(findings.some((f) => f.line === 2 && f.kind === 'direct Tailwind palette shade'));
  assert.ok(findings.some((f) => f.line === 2 && f.kind === 'literal hex color'));
  assert.ok(findings.some((f) => f.line === 3 && f.kind === 'literal color function'));
});

test('CLI checks only requested files and returns meaningful exit codes', async () => {
  const root = await mkdtemp(join(tmpdir(), 'school-color-audit-'));
  try {
    const clean = join(root, 'clean.tsx');
    const dirty = join(root, 'dirty.tsx');
    await writeFile(clean, 'const c = "bg-surface-primary";');
    await writeFile(dirty, 'const c = "bg-rose-50";');
    const script = fileURLToPath(new URL('./audit-colors.mjs', import.meta.url));
    const run = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
    assert.equal(run('--check', clean).status, 0);
    assert.equal(run('--check', dirty).status, 1);
    assert.equal(run(dirty).status, 0);
    assert.equal(run('--check', join(root, 'missing.tsx')).status, 2);
    assert.equal(run('--check').status, 2);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
