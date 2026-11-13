/**
 * Navigation path helpers.
 * These helpers enforce a single strategy for joining role base paths
 * with nav item paths and prevent accidental duplicate prefixes.
 */

function normalizePathSegment(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) {
    return "/";
  }

  const withLeadingSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return withLeadingSlash.replace(/\/+$/g, "") || "/";
}

export function resolveNavPath(path: string, basePathPrefix = ""): string {
  const normalizedPath = normalizePathSegment(path);
  const normalizedBase =
    basePathPrefix && basePathPrefix !== "/"
      ? normalizePathSegment(basePathPrefix)
      : "";

  if (!normalizedBase) {
    return normalizedPath;
  }

  // Already absolute for this role namespace (e.g. /admin/exams)
  if (
    normalizedPath === normalizedBase ||
    normalizedPath.startsWith(`${normalizedBase}/`)
  ) {
    return normalizedPath;
  }

  return normalizedPath === "/" ? normalizedBase : `${normalizedBase}${normalizedPath}`;
}

export function isNavPathActive(currentPath: string, targetPath: string): boolean {
  if (targetPath === "/") {
    return currentPath === "/";
  }

  return currentPath === targetPath || currentPath.startsWith(`${targetPath}/`);
}
