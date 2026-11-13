import fs from "node:fs";
import path from "node:path";

const PROJECT_ROOT = process.cwd();
const APP_LOCALE_ROOT = path.join(PROJECT_ROOT, "src", "app", "[locale]");

const NAV_CONFIGS = [
  { file: "src/config/navigation/admin.tsx", basePrefix: "/admin" },
  { file: "src/config/navigation/super-admin.tsx", basePrefix: "/super-admin" },
];

function normalizePathSegment(input) {
  const trimmed = input.trim();
  if (!trimmed) {
    return "/";
  }

  const withLeadingSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return withLeadingSlash.replace(/\/+$/g, "") || "/";
}

function resolveNavPath(pathValue, basePathPrefix = "") {
  const normalizedPath = normalizePathSegment(pathValue);
  const normalizedBase =
    basePathPrefix && basePathPrefix !== "/"
      ? normalizePathSegment(basePathPrefix)
      : "";

  if (!normalizedBase) {
    return normalizedPath;
  }

  if (
    normalizedPath === normalizedBase ||
    normalizedPath.startsWith(`${normalizedBase}/`)
  ) {
    return normalizedPath;
  }

  return normalizedPath === "/" ? normalizedBase : `${normalizedBase}${normalizedPath}`;
}

function walk(dirPath, collector) {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath, collector);
      continue;
    }

    if (entry.isFile() && entry.name === "page.tsx") {
      collector.push(fullPath);
    }
  }
}

function pageFileToRoute(pageFilePath) {
  const relative = path.relative(APP_LOCALE_ROOT, pageFilePath);
  const withoutPage = relative.replace(/[\\/]page\.tsx$/, "");
  if (!withoutPage) {
    return "/";
  }
  return `/${withoutPage.replace(/\\/g, "/")}`;
}

function routePatternFromAppRoute(appRoute) {
  // Convert dynamic segments like /users/[id] to a matchable regex.
  const escaped = appRoute.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const withSingleDynamic = escaped.replace(/\\\[([^\]]+)\\\]/g, "[^/]+");
  return new RegExp(`^${withSingleDynamic}$`);
}

function extractNavPaths(filePath) {
  const absolutePath = path.join(PROJECT_ROOT, filePath);
  const source = fs.readFileSync(absolutePath, "utf8");
  const paths = [];
  const pattern = /path:\s*"([^"]+)"/g;
  let match = pattern.exec(source);
  while (match) {
    paths.push(match[1]);
    match = pattern.exec(source);
  }
  return paths;
}

const pageFiles = [];
walk(APP_LOCALE_ROOT, pageFiles);
const appRoutes = pageFiles.map(pageFileToRoute);
const appRoutePatterns = appRoutes.map((route) => ({
  route,
  pattern: routePatternFromAppRoute(route),
}));

const missingPaths = [];

for (const config of NAV_CONFIGS) {
  const rawPaths = extractNavPaths(config.file);
  for (const rawPath of rawPaths) {
    if (rawPath.startsWith("http://") || rawPath.startsWith("https://")) {
      continue;
    }

    const resolved = resolveNavPath(rawPath, config.basePrefix);
    const exists = appRoutePatterns.some(({ pattern }) => pattern.test(resolved));
    if (!exists) {
      missingPaths.push({
        config: config.file,
        rawPath,
        resolvedPath: resolved,
      });
    }
  }
}

if (missingPaths.length > 0) {
  console.error("Navigation validation failed. Missing routes:");
  for (const entry of missingPaths) {
    console.error(
      `- ${entry.config}: "${entry.rawPath}" -> "${entry.resolvedPath}" does not match any app route`
    );
  }
  process.exit(1);
}

console.log("Navigation validation passed. All configured links map to app routes.");
