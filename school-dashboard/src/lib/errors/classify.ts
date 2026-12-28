/** Stable presentation categories. Raw API payloads remain available to callers
 * for field mapping and diagnostics; they must not be shown to users. */
export type ErrorKind =
  | 'connection' | 'timeout' | 'invalidCredentials' | 'accountUnavailable'
  | 'sessionExpired' | 'forbidden' | 'notFound' | 'conflict'
  | 'invalidInput' | 'rateLimited' | 'serviceUnavailable' | 'outcomeUnknown' | 'unexpected';

type ErrorShape = {
  code?: unknown;
  name?: unknown;
  status?: unknown;
  statusCode?: unknown;
  response?: { status?: unknown; data?: { message?: unknown } };
};

export function classifyError(error: unknown, context: 'login' | 'general' = 'general'): ErrorKind {
  const value = error && typeof error === 'object' ? error as ErrorShape : {};
  const status = value.response?.status ?? value.status ?? value.statusCode;
  const message = value.response?.data?.message;
  if (status === 401 && context === 'login') {
    if (typeof message === 'string' && /^account (locked|inactive|suspended|disabled|pending)/i.test(message)) return 'accountUnavailable';
    return 'invalidCredentials';
  }
  if (status === 401) return 'sessionExpired';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'notFound';
  if (status === 409) return 'conflict';
  if (status === 400 || status === 422) return 'invalidInput';
  if (status === 429) return 'rateLimited';
  if (status === 408 || status === 504 || value.code === 'ECONNABORTED' || value.code === 'ETIMEDOUT' || value.name === 'TimeoutError') return 'timeout';
  if (typeof status === 'number' && status >= 500) return 'serviceUnavailable';
  if (value.code === 'ERR_NETWORK' || value.code === 'ECONNREFUSED' || value.code === 'CONNECTION_ERROR') return 'connection';
  return 'unexpected';
}
