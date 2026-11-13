import fs from "node:fs";
import path from "node:path";

const PROJECT_ROOT = process.cwd();
const MESSAGES_ROOT = path.join(PROJECT_ROOT, "messages");

const BOM = [0xef, 0xbb, 0xbf];
const MOJIBAKE_PATTERN = /(?:Ø.|Ù.|Ã.|Â.){2,}/;
const REPLACEMENT_CHAR_PATTERN = /�/;

function hasUtf8Bom(buffer) {
  return (
    buffer.length >= 3 &&
    buffer[0] === BOM[0] &&
    buffer[1] === BOM[1] &&
    buffer[2] === BOM[2]
  );
}

function collectJsonFiles(dirPath, collector) {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      collectJsonFiles(fullPath, collector);
      continue;
    }
    if (entry.isFile() && entry.name.endsWith(".json")) {
      collector.push(fullPath);
    }
  }
}

function isMostlyQuestionMarks(value) {
  const compact = value.replace(/\s/g, "");
  if (compact.length < 4) return false;
  const questions = (compact.match(/\?/g) || []).length;
  return questions / compact.length >= 0.5;
}

function walkValues(value, pathPrefix, visit) {
  if (typeof value === "string") {
    visit(pathPrefix, value);
    return;
  }

  if (Array.isArray(value)) {
    value.forEach((item, index) => walkValues(item, `${pathPrefix}[${index}]`, visit));
    return;
  }

  if (value && typeof value === "object") {
    for (const [key, nested] of Object.entries(value)) {
      const nextPath = pathPrefix ? `${pathPrefix}.${key}` : key;
      walkValues(nested, nextPath, visit);
    }
  }
}

function validateFile(filePath, issues) {
  const relativeFile = path.relative(PROJECT_ROOT, filePath).replace(/\\/g, "/");
  const raw = fs.readFileSync(filePath);

  if (hasUtf8Bom(raw)) {
    issues.push({
      file: relativeFile,
      kind: "BOM",
      message: "UTF-8 BOM detected. JSON translation files must be UTF-8 without BOM.",
    });
  }

  const text = raw.toString("utf8");
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    issues.push({
      file: relativeFile,
      kind: "JSON_PARSE",
      message: `Invalid JSON: ${error.message}`,
    });
    return;
  }

  const isArabicLocale = relativeFile.includes("/messages/ar/");

  walkValues(parsed, "", (valuePath, value) => {
    if (REPLACEMENT_CHAR_PATTERN.test(value)) {
      issues.push({
        file: relativeFile,
        kind: "REPLACEMENT_CHAR",
        path: valuePath,
        message: "Invalid replacement character (�) detected.",
      });
    }

    if (isArabicLocale && MOJIBAKE_PATTERN.test(value)) {
      issues.push({
        file: relativeFile,
        kind: "MOJIBAKE",
        path: valuePath,
        message: "Possible mojibake detected (e.g., Ø§Ù„...).",
      });
    }

    if (isArabicLocale && isMostlyQuestionMarks(value)) {
      issues.push({
        file: relativeFile,
        kind: "QUESTION_MARKS",
        path: valuePath,
        message: "Value appears to be corrupted to question marks.",
      });
    }
  });
}

function run() {
  if (!fs.existsSync(MESSAGES_ROOT)) {
    console.error("i18n encoding check failed: messages directory not found.");
    process.exit(1);
  }

  const jsonFiles = [];
  collectJsonFiles(MESSAGES_ROOT, jsonFiles);

  const issues = [];
  jsonFiles.forEach((filePath) => validateFile(filePath, issues));

  if (issues.length > 0) {
    console.error("i18n encoding check failed:");
    issues.forEach((issue) => {
      const location = issue.path ? `${issue.file} (${issue.path})` : issue.file;
      console.error(`- [${issue.kind}] ${location}: ${issue.message}`);
    });
    process.exit(1);
  }

  console.log("i18n encoding check passed.");
}

run();
