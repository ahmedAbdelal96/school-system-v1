export const NFC_TAG_STATUSES = [
  'UNASSIGNED',
  'ACTIVE',
  'INACTIVE',
  'LOST',
  'STOLEN',
  'BROKEN',
  'REPLACED',
] as const;

export type NfcTagStatus = (typeof NFC_TAG_STATUSES)[number];

export const CARD_USAGE_TYPES = ['GATE_ENTRY', 'GATE_EXIT', 'CAFETERIA_PURCHASE'] as const;

export type CardUsageType = (typeof CARD_USAGE_TYPES)[number];
