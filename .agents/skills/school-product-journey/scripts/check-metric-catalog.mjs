#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const fields = ['id', 'status', 'name', 'owner', 'source', 'definition', 'scope', 'period', 'unit', 'freshness', 'missingData', 'evidence'];
const nonempty = (value) => typeof value === 'string' && value.trim().length > 0;

export function validateCatalog(catalog) {
  if (!catalog || typeof catalog !== 'object' || Array.isArray(catalog)) return ['catalog must be an object'];
  const errors = [];
  if (catalog.version !== 1) errors.push('version must be 1');
  if (!Array.isArray(catalog.metrics)) return [...errors, 'metrics must be an array'];
  const ids = new Set();
  catalog.metrics.forEach((metric, index) => {
    const where = `metrics[${index}]`;
    if (!metric || typeof metric !== 'object' || Array.isArray(metric)) {
      errors.push(`${where} must be an object`);
      return;
    }
    for (const field of fields) if (!nonempty(metric[field])) errors.push(`${where}.${field} must be a nonempty string`);
    if (nonempty(metric.id)) {
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(metric.id)) errors.push(`${where}.id must be kebab-case`);
      if (ids.has(metric.id)) errors.push(`${where}.id must be unique`);
      ids.add(metric.id);
    }
    if (!['draft', 'verified', 'retired'].includes(metric.status)) errors.push(`${where}.status must be draft, verified or retired`);
    if (!Array.isArray(metric.consumers) || metric.consumers.length === 0 || metric.consumers.some((c) => !nonempty(c))) {
      errors.push(`${where}.consumers must be a nonempty array of nonempty strings`);
    }
    if (metric.status === 'verified') {
      for (const field of fields) if (typeof metric[field] === 'string' && metric[field].trim().toUpperCase() === 'UNKNOWN') errors.push(`${where}.${field} cannot be UNKNOWN when verified`);
      if (Array.isArray(metric.consumers) && metric.consumers.some((c) => typeof c === 'string' && c.trim().toUpperCase() === 'UNKNOWN')) errors.push(`${where}.consumers cannot include UNKNOWN when verified`);
    }
  });
  return errors;
}

export async function main(args) {
  if (args.length !== 1 || args[0].startsWith('--')) {
    console.error('Usage: node check-metric-catalog.mjs <catalog.json>');
    return 2;
  }
  try {
    const catalog = JSON.parse(await readFile(args[0], 'utf8'));
    const errors = validateCatalog(catalog);
    if (errors.length) {
      for (const error of errors) console.error(error);
      return 1;
    }
    console.log('Catalog structure valid; business correctness and reconciliation are not verified.');
    return 0;
  } catch (error) {
    console.error(`Unable to read catalog: ${error.message}`);
    return 2;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await main(process.argv.slice(2));
