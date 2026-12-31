/**
 * ============================================================================
 * School Management System - Middleware
 * ============================================================================
 *
 * Handles authentication, role-based access control, and i18n routing.
 *
 * Features:
 * 1. Authentication verification for protected routes
 * 2. Role-based access control (RBAC)
 * 3. Redirect authenticated users away from auth pages
 * 4. Internationalization (i18n) routing
 *
 * ⚠️ Runs on Edge Runtime - limited APIs available
 *
 * @module middleware
 * @version 2.0.0 - Refactored for School Management System
 */

import { NextRequest, NextResponse, type NextRequest as NextRequestType } from "next/server";
import createIntlMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import { identityCookieMatches, portalAccess, verifyPortalSession } from "./lib/auth/verified-portal-session";

// ============================================
// Auth Constants (inline for Edge Runtime)
// ============================================

const ACCESS_TOKEN_COOKIE = "school_access_token";
const USER_ROLE_COOKIE = "school_user_role";

/**
 * Public routes - no authentication required
 */
const PUBLIC_ROUTES = [
  "/signin",
  "/signup",
  "/force-change-password",
  "/reset-password",
  "/forgot-password",
  "/verify-email",
  "/service-unavailable",
  "/admission",
];

/**
 * Auth routes - redirect authenticated users away
 */
const AUTH_ROUTES = ["/signin", "/signup"];

/**
 * Super Admin routes - platform-level management
 */
const SUPER_ADMIN_ROUTES = ["/super-admin"];
const ADMIN_APP_ROUTES = ["/admin"];

/**
 * Role-based route access mapping
 * Defines which routes each role can access
 */
const ROLE_ROUTE_ACCESS: Record<string, string[]> = {
  Superadmin: ["*"],
  ITSupport: ["*"],
  Admin: [
    "/dashboard", "/students", "/teachers", "/parents", "/staff", 
    "/classes", "/subjects", "/timetables", "/attendance", "/exams", 
    "/grades", "/fees", "/library", "/transport", "/inventory",
    "/announcements", "/events", "/reports", "/settings",
    "/admin", "/notifications", "/profile", // Admin-specific routes
  ],
  Manager: [
    "/dashboard", "/students", "/teachers", "/classes",
    "/attendance", "/reports", "/notifications", "/profile", "/settings",
    "/admin",
  ],
  Teacher: [
    "/dashboard", "/my-classes", "/my-subjects", "/attendance",
    "/grades", "/materials", "/announcements",
    "/notifications", "/profile", "/settings",
    "/teacher", // Teacher-specific routes (including /teacher/homework)
  ],
  Student: [
    "/dashboard", "/my-grades", "/my-attendance", 
    "/materials", "/announcements", "/notifications", "/profile",
    "/student", // Student-specific routes (including /student/homework)
  ],
  Parent: [
    "/dashboard", "/my-children", "/grades", "/attendance",
    "/announcements", "/messages", "/notifications", "/profile",
    "/parent",
  ],
  Librarian: ["/staff", "/notifications", "/profile", "/admin/library", "/admin/reports/library"],
  Accountant: ["/staff", "/notifications", "/profile", "/admin/fees-finance", "/admin/reports/finance", "/admin/finance-expenses", "/admin/finance-purchases", "/admin/income-statement"],
  Nurse: ["/staff", "/notifications", "/profile", "/admin/medical-records", "/admin/students", "/admin/reports/medical"],
  BusDriver: ["/driver", "/staff/requests", "/notifications", "/profile"],
  CafeteriaStaff: ["/staff", "/notifications", "/profile", "/admin/cafeteria"],
  Counselor: ["/staff", "/notifications", "/profile", "/admin/students", "/admin/complaints"],
  Receptionist: ["/staff", "/notifications", "/profile", "/admin/students", "/admin/attendance/check-in"],
  Security: ["/staff", "/notifications", "/profile", "/admin/students", "/admin/attendance/check-in"],
  Staff: ["/staff", "/notifications", "/profile"],
  HR: ["/staff", "/notifications", "/profile", "/admin/teachers"],
  ITSchool: ["/dashboard", "/settings", "/users", "/admin", "/profile", "/notifications"],
  Auditor: ["/staff", "/notifications", "/profile", "/admin/reports", "/admin/audit-logs"],
  Developer: ["*"],
  Partner: ["/partner", "/notifications", "/profile"],
  Guest: ["/guest", "/notifications", "/profile"],
  Other: ["/dashboard", "/profile"],
};

const DEFAULT_LOGIN_REDIRECT = "/dashboard";
const LOGIN_PAGE = "/signin";

// ============================================
// i18n Middleware
// ============================================

const intlMiddleware = createIntlMiddleware(routing);

// ============================================
// Helper Functions
// ============================================

/**
 * Extract user info from cookies
 * In production, should decode JWT for role validation
 */
function tryDecodeJwtPayload(token: string): Record<string, any> | null {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;

    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const normalized =
      base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const decoded = atob(normalized);
    return JSON.parse(decoded) as Record<string, any>;
  } catch {
    return null;
  }
}

function getUserFromToken(request: NextRequest): { role: string; roles?: string[] } | null {
  const token = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  if (!token || token.length === 0) return null;

  try {
    // Prefer the current token snapshot to a possibly stale role cookie. This
    // is for navigation only; the API verifies the token and permissions.
    const payload = tryDecodeJwtPayload(token);
    if (payload) {
      const roleFromPayload = typeof payload.role === 'string' ? payload.role : undefined;
      const rolesFromPayload = Array.isArray(payload.roles)
        ? payload.roles.filter((role): role is string => typeof role === 'string' && role.length > 0)
        : roleFromPayload ? [roleFromPayload] : [];
      if (rolesFromPayload.length > 0) {
        return { role: rolesFromPayload[0], roles: rolesFromPayload };
      }
    }

    // Get role from dedicated cookie (set during login)
    const userRole = request.cookies.get(USER_ROLE_COOKIE)?.value;

    // Try to parse if it's JSON (array of roles)
    if (userRole) {
      try {
        const roles = JSON.parse(userRole);
        if (Array.isArray(roles)) {
          return { role: roles[0], roles };
        }
      } catch {
        // Not JSON, treat as single role
      }
      return { role: userRole, roles: [userRole] };
    }

    // If we cannot resolve role confidently, treat as unauthenticated
    // to avoid granting unintended route access.
    return null;
  } catch {
    return null;
  }
}

/**
 * Get redirect URL based on user role
 */
function getRedirectByRole(role: string, locale: string): string {
  switch (role) {
    case "Superadmin":
    case "ITSupport":
      return `/${locale}/super-admin/dashboard`;
    case "Admin":
    case "Manager":
    case "ITSchool":
    case "Developer":
      return `/${locale}/admin/dashboard`;
    case "Teacher":
      return `/${locale}/teacher/dashboard`;
    case "Student":
      return `/${locale}/student`;
    case "Parent":
      return `/${locale}/parent`;
    case "BusDriver":
      return `/${locale}/driver`;
    case "Partner":
      return `/${locale}/partner`;
    case "Guest":
      return `/${locale}/guest`;
    case "Accountant":
      // مكتب المحاسب: شاشة واحدة هي بيت المحاسب الافتراضي عند الدخول.
      return `/${locale}/admin/fees-finance/desk`;
    case "HR":
    case "Librarian":
    case "Nurse":
    case "CafeteriaStaff":
    case "Counselor":
    case "Receptionist":
    case "Security":
    case "Staff":
    case "Auditor":
    case "Other":
      // Role home: daily tasks and one-click quick actions per role.
      return `/${locale}/staff`;
    default:
      return `/${locale}/admin/dashboard`;
  }
}

/**
 * Extract path without locale prefix
 */
function getPathWithoutLocale(pathname: string): string {
  const locales = routing.locales;
  for (const locale of locales) {
    if (pathname.startsWith(`/${locale}/`)) {
      return pathname.substring(locale.length + 1);
    }
    if (pathname === `/${locale}`) {
      return "/";
    }
  }
  return pathname;
}

/**
 * Check if route is public
 */
function isPublicRoute(pathname: string): boolean {
  const pathWithoutLocale = getPathWithoutLocale(pathname);
  return PUBLIC_ROUTES.some(
    (route) =>
      pathWithoutLocale === route || pathWithoutLocale.startsWith(`${route}/`)
  );
}

/**
 * Check if route is an auth route
 */
function isAuthRoute(pathname: string): boolean {
  const pathWithoutLocale = getPathWithoutLocale(pathname);
  return AUTH_ROUTES.some(
    (route) =>
      pathWithoutLocale === route || pathWithoutLocale.startsWith(`${route}/`)
  );
}

/**
 * Check if route is super admin only
 */
function isSuperAdminRoute(pathname: string): boolean {
  const pathWithoutLocale = getPathWithoutLocale(pathname);
  return SUPER_ADMIN_ROUTES.some(
    (route) =>
      pathWithoutLocale === route || pathWithoutLocale.startsWith(`${route}/`)
  );
}

function isAdminAppRoute(pathname: string): boolean {
  const pathWithoutLocale = getPathWithoutLocale(pathname);
  return ADMIN_APP_ROUTES.some(
    (route) =>
      pathWithoutLocale === route || pathWithoutLocale.startsWith(`${route}/`)
  );
}

/**
 * Get current locale from pathname
 */
function getCurrentLocale(pathname: string): string {
  const locales = routing.locales;
  for (const locale of locales) {
    if (pathname.startsWith(`/${locale}/`) || pathname === `/${locale}`) {
      return locale;
    }
  }
  return routing.defaultLocale;
}

/**
 * Check if user has access to a specific route
 */
function hasRouteAccess(role: string, pathname: string): boolean {
  const pathWithoutLocale = getPathWithoutLocale(pathname);
  const allowedRoutes = ROLE_ROUTE_ACCESS[role] || [];

  // Wildcard access
  if (allowedRoutes.includes("*")) return true;

  // Check if any allowed route matches the current path
  return allowedRoutes.some(
    (route) =>
      pathWithoutLocale === route ||
      pathWithoutLocale.startsWith(`${route}/`) ||
      route === "/" && pathWithoutLocale === ""
  );
}

// ============================================
// Main Middleware
// ============================================

export default async function middleware(
  request: NextRequestType
): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  // Skip middleware for static files and API routes
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api")
  ) {
    return NextResponse.next();
  }

  // Get auth status
  const locale = getCurrentLocale(pathname);
  let user = getUserFromToken(request);
  const platformRoute = isSuperAdminRoute(pathname);
  const schoolAdminRoute = isAdminAppRoute(pathname);

  if (platformRoute || schoolAdminRoute) {
    const token = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
    if (!token) {
      const loginUrl = new URL(`/${locale}${LOGIN_PAGE}`, request.url);
      loginUrl.searchParams.set('callbackUrl', `${pathname}${request.nextUrl.search}`);
      return NextResponse.redirect(loginUrl);
    }
    const session = await verifyPortalSession(token);
    if (session.status === 'unauthenticated' ||
        (session.status === 'authenticated' && !identityCookieMatches(request.cookies.get('school_user_data')?.value, session.user))) {
      const loginUrl = new URL(`/${locale}${LOGIN_PAGE}`, request.url);
      loginUrl.searchParams.set('callbackUrl', `${pathname}${request.nextUrl.search}`);
      const response = NextResponse.redirect(loginUrl);
      response.cookies.delete(ACCESS_TOKEN_COOKIE);
      response.cookies.delete(USER_ROLE_COOKIE);
      response.cookies.delete('school_user_data');
      return response;
    }
    if (session.status === 'unavailable') {
      const errorUrl = request.nextUrl.clone();
      errorUrl.pathname = `/${locale}/service-unavailable`;
      const requestHeaders = new Headers(request.headers);
      requestHeaders.set('x-school-locale', locale);
      const response = NextResponse.rewrite(errorUrl, { status: 503, request: { headers: requestHeaders } });
      response.headers.set('Cache-Control', 'no-store');
      return response;
    }
    if (session.status === 'forbidden') {
      return new NextResponse(locale === 'ar' ? 'لا يمكن الدخول إلى هذه الصفحة.' : 'You cannot access this page.', { status: 403 });
    }
    const { roles, schoolId } = session.user;
    const platformUser = schoolId === null && roles.some((role) => role === 'Superadmin' || role === 'ITSupport');
    const scopedPath = getPathWithoutLocale(pathname);
    // Specialized staff may open only their own slice of the admin screens;
    // the API still enforces role permissions per endpoint.
    const ROLE_ADMIN_PREFIXES: Record<string, string[]> = {
      Accountant: ['/admin/fees-finance', '/admin/reports/finance', '/admin/finance-expenses', '/admin/finance-purchases', '/admin/income-statement'],
      Librarian: ['/admin/library', '/admin/reports/library'],
      Nurse: ['/admin/medical-records', '/admin/students', '/admin/reports/medical'],
      CafeteriaStaff: ['/admin/cafeteria'],
      Counselor: ['/admin/students', '/admin/complaints'],
      Receptionist: ['/admin/students', '/admin/attendance/check-in'],
      Security: ['/admin/students', '/admin/attendance/check-in'],
      HR: ['/admin/teachers'],
      Auditor: ['/admin/reports'],
    };
    const scopedRoleAccess = !platformRoute && schoolId !== null && roles.some((role) =>
      (ROLE_ADMIN_PREFIXES[role] ?? []).some(
        (prefix) => scopedPath === prefix || scopedPath.startsWith(`${prefix}/`),
      ),
    );
    const access = scopedRoleAccess ? 'allow' : portalAccess(session.user, platformRoute ? 'platform' : 'school');
    if (access === 'school') return NextResponse.redirect(new URL(`/${locale}/admin/dashboard`, request.url));
    if (access === 'platform') return NextResponse.redirect(new URL(`/${locale}/super-admin/dashboard`, request.url));
    if (access === 'forbidden') {
      return new NextResponse(locale === 'ar' ? 'ليس لديك صلاحية لدخول هذه الصفحة.' : 'You do not have permission to access this page.', { status: 403 });
    }
    user = { role: platformUser ? roles.find((role) => role === 'Superadmin' || role === 'ITSupport')! : roles.find((role) => ['Admin', 'Manager', 'ITSchool', 'Developer'].includes(role)) || (scopedRoleAccess ? roles.find((role) => ROLE_ADMIN_PREFIXES[role]) ?? '' : ''), roles };
  }
  const isAuthenticated = !!user;
  const isPublic = isPublicRoute(pathname);
  const isAuth = isAuthRoute(pathname);
  const pathWithoutLocale = getPathWithoutLocale(pathname);

  // Debug logging (remove in production)
  console.log(
    `[Middleware] Path: ${pathname}, Auth: ${isAuthenticated}, Role: ${user?.role || "none"}, Public: ${isPublic}`
  );

  // ============================================
  // Case 1: Authenticated user on auth pages
  // Redirect to appropriate dashboard
  // ============================================
  if (isAuth && isAuthenticated && user) {
    const redirectUrl = getRedirectByRole(user.role, locale);
    console.log(`[Middleware] Redirecting authenticated user to: ${redirectUrl}`);
    return NextResponse.redirect(new URL(redirectUrl, request.url));
  }

  // ============================================
  // Case 2: Role-based access control
  // Check if user has permission for the route
  // ============================================
  if (isAuthenticated && user) {
    // The locale root has no page: send signed-in users to their own portal.
    if (pathWithoutLocale === "/") {
      return NextResponse.redirect(new URL(getRedirectByRole(user.role, locale), request.url));
    }
    // Legacy route guard:
    // Some old links still point to /{locale}/dashboard while new app uses role-prefixed dashboards.
    if (pathWithoutLocale === "/dashboard") {
      const redirectUrl = getRedirectByRole(user.role, locale);
      return NextResponse.redirect(new URL(redirectUrl, request.url));
    }

    // Super Admin routes - require Superadmin or ITSupport
    if (isSuperAdminRoute(pathname)) {
      if (!["Superadmin", "ITSupport"].includes(user.role)) {
        console.log(
          `[Middleware] Access denied: ${user.role} tried to access super-admin`
        );
        const redirectUrl = getRedirectByRole(user.role, locale);
        return NextResponse.redirect(new URL(redirectUrl, request.url));
      }
    }
    // Admin app routes are school-scoped and must still pass the same role route
    // policy used by the rest of the application. Platform roles use the
    // separate super-admin workspace, while restricted roles are redirected
    // before the admin shell can render.
    else if (isAdminAppRoute(pathname)) {
      if (
        ["Superadmin", "ITSupport"].includes(user.role) ||
        !hasRouteAccess(user.role, pathname)
      ) {
        const redirectUrl = getRedirectByRole(user.role, locale);
        return NextResponse.redirect(new URL(redirectUrl, request.url));
      }
    }
    // Regular routes - check role access
    else if (!isPublic && !hasRouteAccess(user.role, pathname)) {
      console.log(
        `[Middleware] Access denied: ${user.role} cannot access ${pathWithoutLocale}`
      );
      const redirectUrl = getRedirectByRole(user.role, locale);
      return NextResponse.redirect(new URL(redirectUrl, request.url));
    }
  }

  // ============================================
  // Case 3: Unauthenticated on protected route
  // Redirect to login with callback URL
  // ============================================
  if (!isPublic && !isAuthenticated) {
    const loginUrl = new URL(`/${locale}${LOGIN_PAGE}`, request.url);
    if (pathWithoutLocale !== "/") {
      loginUrl.searchParams.set("callbackUrl", `${pathname}${request.nextUrl.search}`);
    }

    console.log(`[Middleware] Redirecting to login: ${loginUrl.toString()}`);
    return NextResponse.redirect(loginUrl);
  }

  // ============================================
  // Case 4: Normal request - apply i18n
  // ============================================
  // The root layout is above the dynamic [locale] segment and cannot read its
  // params. Forward the locale derived from the pathname so the server can set
  // the document's lang/dir attributes without a client-side DOM mutation.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-school-locale", locale);
  const localizedRequest = new NextRequest(request, { headers: requestHeaders });
  return intlMiddleware(localizedRequest);
}

// ============================================
// Middleware Configuration
// ============================================

export const config = {
  // Match all paths except:
  // - API routes
  // - Static files
  // - Next.js internal routes
  matcher: ["/", "/(ar|en)/:path*", "/((?!api|_next|_vercel|.*\\..*).*)"
  ],
};
