import ar from '../../../messages/ar/common.json';
import en from '../../../messages/en/common.json';
import { classifyError, type ErrorKind } from './classify';

export function errorMessage(kind: ErrorKind, locale: string): string {
  return (locale === 'en' ? en : ar).systemErrors[kind];
}

export function userErrorMessage(error: unknown, locale: string, context: 'login' | 'general' = 'general'): string {
  return errorMessage(classifyError(error, context), locale);
}

export function browserErrorMessage(error: unknown, options?: { mutation?: boolean }): string {
  const locale = typeof window === 'undefined' ? 'ar' : window.location.pathname.split('/')[1];
  const kind = classifyError(error);
  // A lost response does not establish whether a write was committed.
  if (options?.mutation && ['connection', 'timeout', 'serviceUnavailable'].includes(kind)) {
    return errorMessage('outcomeUnknown', locale);
  }
  return errorMessage(kind, locale);
}
