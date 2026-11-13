export const DEFAULT_COUNTER_KEYS = [
  'total',
  'active',
  'inactive',
  'deleted',
  'archived',
  'draft',
  'pending',
  'approved',
  'rejected',
  'published',
  'unpublished',
  'completed',
  'cancelled',
  'suspended',
  'enabled',
  'disabled',
  'locked',
  'maintenance',
  'upcoming',
  'ongoing',
] as const;

export type DefaultCounterKey = (typeof DEFAULT_COUNTER_KEYS)[number];
