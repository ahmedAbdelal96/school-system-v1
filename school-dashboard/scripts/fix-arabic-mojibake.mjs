#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const args = new Set(process.argv.slice(2));
const write = args.has("--write");
const checkOnly = !write;

const projectRoot = process.cwd();
const targetRoot = path.join(projectRoot, "messages", "ar");

const mojibakeRegex = /[ÃÂØÙ�]/;
const arabicRegex = /[\u0600-\u06FF]/g;

const cp1252Map = new Map([
  [8364, 0x80], [8218, 0x82], [402, 0x83], [8222, 0x84], [8230, 0x85],
  [8224, 0x86], [8225, 0x87], [710, 0x88], [8240, 0x89], [352, 0x8A],
  [8249, 0x8B], [338, 0x8C], [381, 0x8E], [8216, 0x91], [8217, 0x92],
  [8220, 0x93], [8221, 0x94], [8226, 0x95], [8211, 0x96], [8212, 0x97],
  [732, 0x98], [8482, 0x99], [353, 0x9A], [8250, 0x9B], [339, 0x9C],
  [382, 0x9E], [376, 0x9F],
]);

function listJsonFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  const stack = [dir];

  while (stack.length) {
    const current = stack.pop();
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else if (entry.isFile() && entry.name.endsWith(".json")) {
        out.push(fullPath);
      }
    }
  }

  return out;
}

function arabicCount(text) {
  return (text.match(arabicRegex) || []).length;
}

function mojibakeCount(text) {
  return (text.match(mojibakeRegex) || []).length;
}

function scoreText(text) {
  return arabicCount(text) * 3 - mojibakeCount(text) * 4;
}

function toWin1252Bytes(text) {
  const bytes = [];
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    if (code <= 0xff) {
      bytes.push(code);
      continue;
    }

    const mapped = cp1252Map.get(code);
    if (mapped !== undefined) {
      bytes.push(mapped);
      continue;
    }

    // If we cannot map it safely, abort this decode attempt.
    return null;
  }
  return Buffer.from(bytes);
}

function decodeMojibakeCandidate(text) {
  const bytes = toWin1252Bytes(text);
  if (!bytes) return null;
  return bytes.toString("utf8");
}

function maybeDecodeMojibake(text) {
  if (!mojibakeRegex.test(text)) return { changed: false, value: text };

  let best = text;
  let bestScore = scoreText(text);
  let changed = false;

  for (let i = 0; i < 4; i += 1) {
    const candidate = decodeMojibakeCandidate(best);
    if (!candidate || candidate === best) break;
    if (candidate.includes("�")) break;

    const candidateScore = scoreText(candidate);
    if (candidateScore <= bestScore) break;

    best = candidate;
    bestScore = candidateScore;
    changed = true;

    if (!mojibakeRegex.test(best)) break;
  }

  return { changed, value: best };
}

function fixObject(node) {
  if (typeof node === "string") {
    return maybeDecodeMojibake(node);
  }

  if (Array.isArray(node)) {
    let changed = false;
    const value = node.map((item) => {
      const fixed = fixObject(item);
      changed = changed || fixed.changed;
      return fixed.value;
    });
    return { changed, value };
  }

  if (node && typeof node === "object") {
    let changed = false;
    const value = {};
    for (const [key, item] of Object.entries(node)) {
      const fixed = fixObject(item);
      changed = changed || fixed.changed;
      value[key] = fixed.value;
    }
    return { changed, value };
  }

  return { changed: false, value: node };
}

function main() {
  const files = listJsonFiles(targetRoot);
  if (files.length === 0) {
    console.log("No Arabic JSON files found under messages/ar.");
    process.exit(0);
  }

  const changedFiles = [];
  const parseErrors = [];

  for (const file of files) {
    try {
      const raw = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "");
      const parsed = JSON.parse(raw);
      const fixed = fixObject(parsed);

      if (fixed.changed) {
        changedFiles.push(file);
        if (write) {
          fs.writeFileSync(file, `${JSON.stringify(fixed.value, null, 2)}\n`, "utf8");
        }
      }
    } catch (error) {
      parseErrors.push({ file, error: error instanceof Error ? error.message : String(error) });
    }
  }

  if (checkOnly) {
    if (changedFiles.length === 0 && parseErrors.length === 0) {
      console.log("Arabic mojibake check passed.");
      return;
    }

    if (changedFiles.length) {
      console.log(`Potential mojibake detected in ${changedFiles.length} file(s):`);
      for (const file of changedFiles) {
        console.log(`- ${path.relative(projectRoot, file)}`);
      }
      console.log("\nRun with --write to apply safe fixes.");
    }

    if (parseErrors.length) {
      console.log(`\nParse errors in ${parseErrors.length} file(s):`);
      for (const item of parseErrors) {
        console.log(`- ${path.relative(projectRoot, item.file)} => ${item.error}`);
      }
    }

    process.exit(changedFiles.length || parseErrors.length ? 1 : 0);
  }

  console.log(`Applied fixes to ${changedFiles.length} file(s).`);
  if (parseErrors.length) {
    console.log(`Skipped ${parseErrors.length} file(s) because of parse errors:`);
    for (const item of parseErrors) {
      console.log(`- ${path.relative(projectRoot, item.file)} => ${item.error}`);
    }
  }
}

main();
