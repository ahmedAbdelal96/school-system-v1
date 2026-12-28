export type VerifiedUser = { sub: string; roles: string[]; schoolId: string | null };
export type VerifiedPortalSession =
  | { status: 'authenticated'; user: VerifiedUser }
  | { status: 'unauthenticated' }
  | { status: 'unavailable' }
  | { status: 'forbidden' };

/** Backend validates the token, account state, token version and current roles. */
export async function verifyPortalSession(token: string, request: typeof fetch = fetch): Promise<VerifiedPortalSession> {
  const base = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1').replace(/\/+$/, '');
  try {
    const response = await request(`${base}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (response.status === 401) return { status: 'unauthenticated' };
    if (response.status === 403) return { status: 'forbidden' };
    if (!response.ok) return { status: 'unavailable' };
    const payload = await response.json();
    const user = payload?.user ?? payload?.data?.user;
    if (!user || typeof user.sub !== 'string' || !user.sub || !Array.isArray(user.roles) || user.roles.length === 0 ||
        !user.roles.every((role: unknown) => typeof role === 'string') ||
        !(user.schoolId === null || (typeof user.schoolId === 'string' && user.schoolId.length > 0))) {
      return { status: 'unavailable' };
    }
    return { status: 'authenticated', user: { sub: user.sub, roles: user.roles, schoolId: user.schoolId } };
  } catch {
    return { status: 'unavailable' };
  }
}

/** A stale public identity cookie must never label a different verified session. */
export function identityCookieMatches(raw: string | undefined, user: VerifiedUser): boolean {
  if (!raw) return true;
  try {
    const data = JSON.parse(raw);
    if (!data || data.id !== user.sub || typeof data.role !== 'string' || !user.roles.includes(data.role)) return false;
    const tenantId = data.tenant?.id;
    return !tenantId || (typeof tenantId === 'string' && tenantId === user.schoolId);
  } catch {
    return false;
  }
}

export function portalAccess(user: VerifiedUser, portal: 'platform' | 'school'): 'allow' | 'school' | 'platform' | 'forbidden' {
  const platform = user.schoolId === null && user.roles.some((role) => role === 'Superadmin' || role === 'ITSupport');
  const school = user.schoolId !== null && user.roles.some((role) => ['Admin', 'Manager', 'ITSchool', 'Developer'].includes(role));
  if (portal === 'platform') return platform ? 'allow' : school ? 'school' : 'forbidden';
  return school ? 'allow' : platform ? 'platform' : 'forbidden';
}
