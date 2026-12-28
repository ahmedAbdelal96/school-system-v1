#!/usr/bin/env node
// Scoped heuristic: inspect only explicitly supplied files; never modify them.
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const checks = [
  ['literal hex color', /#[\da-fA-F]{3,8}\b/g],
  ['literal color function', /\b(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch)\s*\(/gi],
  ['arbitrary Tailwind color', /\b(?:bg|text|border|outline|ring|fill|stroke|decoration|from|via|to)-\[(?:#|(?:rgb|hsl|hwb|lab|lch|oklab|oklch)\()/gi],
  ['direct Tailwind palette shade', /\b(?:bg|text|border|outline|ring|fill|stroke|decoration|from|via|to)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/g],
];

export function auditText(content) {
  const findings = [];
  for (const [index, line] of content.split(/\r?\n/).entries()) {
    for (const [kind, expression] of checks) {
      expression.lastIndex = 0;
      for (const match of line.matchAll(expression)) {
        findings.push({ line: index + 1, column: match.index + 1, kind, text: match[0] });
      }
    }
  }
  return findings;
}

export async function main(args) {
  const check = args.includes('--check');
  const files = args.filter((arg) => arg !== '--check');
  if (!files.length || files.some((arg) => arg.startsWith('--'))) {
    console.error('Usage: node audit-colors.mjs [--check] <file> [file ...]');
    return 2;
  }
  let count = 0;
  for (const file of files) {
    let content;
    try {
      content = await readFile(file, 'utf8');
    } catch (error) {
      console.error(`${file}: ${error.message}`);
      return 2;
    }
    for (const finding of auditText(content)) {
      count++;
      console.log(`${file}:${finding.line}:${finding.column}: ${finding.kind}: ${finding.text}`);
    }
  }
  console.log(`Color audit: ${count} candidate(s); review context and documented exceptions.`);
  return check && count ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main(process.argv.slice(2));
}
