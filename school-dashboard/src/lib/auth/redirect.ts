/** Accept only local application paths; old middleware encoded callbacks twice. */
export function resolveLoginRedirect(callback: string | null, locale: string): string {
  const fallback = `/${locale}/dashboard`;
  if (!callback) return fallback;

  let candidate = callback;
  // URLSearchParams already decodes once. Handle links produced by older versions.
  if (/^%2f/i.test(candidate)) {
    try {
      candidate = decodeURIComponent(candidate);
    } catch {
      return fallback;
    }
  }

  if (!candidate.startsWith('/') || candidate.startsWith('//') || /[\\\u0000-\u001f\u007f]/.test(candidate)) return fallback;
  try {
    const url = new URL(candidate, 'https://school.invalid');
    if (url.origin !== 'https://school.invalid' || url.pathname.startsWith('//') || /%2f|%5c/i.test(url.pathname)) return fallback;
    const path = url.pathname.replace(/\/+$/, '') || '/';
    if (/^\/(?:ar|en)?$/.test(path) || /^\/(?:ar\/|en\/)?(?:signin|signup)(?:\/|$)/.test(path)) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
