#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export function findPhrases(text, phrases) {
  const hits = [];
  for (const [index, line] of text.split(/\r?\n/).entries()) {
    for (const { phrase, note } of phrases) {
      const column = line.indexOf(phrase);
      if (column >= 0) hits.push({ line: index + 1, column: column + 1, phrase, note });
    }
  }
  return hits;
}

export async function main(args) {
  if (!args.length || args.some((arg) => arg.startsWith('--'))) {
    console.error('Usage: node audit-language.mjs <file> [file ...]');
    return 2;
  }
  try {
    const phrases = JSON.parse(await readFile(new URL('../assets/language-review-phrases.json', import.meta.url), 'utf8'));
    let count = 0;
    for (const file of args) {
      for (const hit of findPhrases(await readFile(file, 'utf8'), phrases)) {
        count++;
        console.log(`${file}:${hit.line}:${hit.column}: ${hit.phrase} — ${hit.note}`);
      }
    }
    console.log(`Language review: ${count} candidate(s). Review context; naturalness is not automatically verified.`);
    return 0;
  } catch (error) {
    console.error(`Unable to run language review: ${error.message}`);
    return 2;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await main(process.argv.slice(2));
