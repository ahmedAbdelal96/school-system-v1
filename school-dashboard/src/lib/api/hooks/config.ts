/**
 * React Query Configuration Constants
 */

export const TIME = {
  SECOND: 1000,
  MINUTE: 60 * 1000,
  HOUR: 60 * 60 * 1000,
  DAY: 24 * 60 * 60 * 1000,
} as const;

export const QUERY_CONFIG = {
  STALE_TIME: TIME.MINUTE * 5,
  GC_TIME: TIME.MINUTE * 10,
} as const;
