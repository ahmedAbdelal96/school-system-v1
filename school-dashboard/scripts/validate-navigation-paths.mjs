import fs from "node:fs";
import path from "node:path";

const PROJECT_ROOT = process.cwd();
const APP_LOCALE_ROOT = path.join(PROJECT_ROOT, "src", "app", "[locale]");

// Every role menu must point at a real route. Relative-path menus declare
// the base prefix their layout renders them with; absolute-path menus use "".
const NAV_CONFIGS = [
  { file: "src/config/navigation/admin.tsx", basePrefix: "/admin" },
  { file: "src/config/navigation/super-admin.tsx", basePrefix: "/super-admin" },
  { file: "src/config/navigation/teacher.tsx", basePrefix: "/teacher" },
  { file: "src/config/navigation/parent.tsx", basePrefix: "/parent" },
  { file: "src/config/navigation/student.tsx", basePrefix: "" },
  { file: "src/config/navigation/accountant.tsx", basePrefix: "" },
  { file: "src/config/navigation/hr.tsx", basePrefix: "" },
  { file: "src/config/navigation/librarian.tsx", basePrefix: "" },
  { file: "src/config/navigation/nurse.tsx", basePrefix: "" },
  { file: "src/config/navigation/bus-driver.tsx", basePrefix: "" },
  { file: "src/config/navigation/staff-roles.tsx", basePrefix: "" },
  { file: "src/config/navigation/partner-guest.tsx", basePrefix: "" },
  { file: "src/features/role-home/role-home-actions.ts", basePrefix: "" },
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
  const segments = withoutPage
    .replace(/\\/g, "/")
    .split("/")
    .filter((segment) => !(segment.startsWith("(") && segment.endsWith(")")));
  return `/${segments.join("/")}`;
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
let checkedPaths = 0;

for (const config of NAV_CONFIGS) {
  const rawPaths = extractNavPaths(config.file);
  for (const rawPath of rawPaths) {
    if (rawPath.startsWith("http://") || rawPath.startsWith("https://")) {
      continue;
    }

    checkedPaths += 1;
    const resolved = resolveNavPath(rawPath.split("?")[0], config.basePrefix);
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

console.log(`Navigation validation passed. ${checkedPaths} configured links map to app routes, 0 dead.`);
