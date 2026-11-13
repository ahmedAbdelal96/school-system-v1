export const DEVICE_EVENT_TYPES = [
  'NFC_SCAN',
  'RFID_SCAN',
  'GATE_ENTRY',
  'GATE_EXIT',
  'BUS_BOARD',
  'BUS_EXIT',
  'CAFETERIA_PURCHASE',
  'GENERIC',
] as const;

export type DeviceEventType = (typeof DEVICE_EVENT_TYPES)[number];

export const DEVICE_EVENT_STATUSES = ['RECEIVED', 'PROCESSING', 'PROCESSED', 'FAILED', 'IGNORED'] as const;

export type DeviceEventStatus = (typeof DEVICE_EVENT_STATUSES)[number];
