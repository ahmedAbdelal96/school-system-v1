export const DEVICE_TYPES = [
  'NFC_READER',
  'RFID_READER',
  'GATE_TERMINAL',
  'BUS_SCANNER',
  'CAFETERIA_POS',
  'CLASSROOM_READER',
  'GENERIC',
] as const;

export type DeviceType = (typeof DEVICE_TYPES)[number];

export const DEVICE_STATUSES = ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'MAINTENANCE'] as const;

export type DeviceStatus = (typeof DEVICE_STATUSES)[number];
