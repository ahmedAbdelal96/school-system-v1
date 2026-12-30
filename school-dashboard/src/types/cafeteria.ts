import type { PaginatedResponse } from '@/lib/api/types';

export const CAFETERIA_ITEM_STATUSES = ['Available', 'Unavailable'] as const;
export type CafeteriaItemStatus = (typeof CAFETERIA_ITEM_STATUSES)[number];

export const CAFETERIA_ORDER_STATUSES = ['Pending', 'Completed', 'Canceled', 'Refunded', 'Failed'] as const;
export type CafeteriaOrderStatus = (typeof CAFETERIA_ORDER_STATUSES)[number];

export interface QueryCafeteriaItemsDto {
  search?: string;
  category?: string;
  status?: CafeteriaItemStatus;
}

export interface CafeteriaItemEntity {
  id: string;
  schoolId: string;
  name: string;
  nameAr?: string | null;
  price: number;
  currency: string;
  category?: string | null;
  stock?: number | null;
  status: CafeteriaItemStatus;
  imageUrl?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CafeteriaOrderItemEntity {
  id: string;
  schoolId?: string | null;
  orderId?: string | null;
  itemId?: string | null;
  quantity?: number | null;
  price?: number | null;
  item?: CafeteriaItemEntity | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CafeteriaOrderEntity {
  id: string;
  schoolId?: string | null;
  studentId?: string | null;
  deviceId?: string | null;
  sourceDeviceEventId?: string | null;
  totalPrice?: number | null;
  status?: CafeteriaOrderStatus | null;
  idempotencyKey?: string | null;
  note?: string | null;
  walletTransactionId?: string | null;
  paidAt?: string | null;
  cancelledAt?: string | null;
  refundedAt?: string | null;
  failedReason?: string | null;
  items?: CafeteriaOrderItemEntity[];
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface CafeteriaOrderItemInputDto {
  itemId: string;
  quantity: number;
}

export interface CreateCafeteriaOrderDto {
  studentId: string;
  items: CafeteriaOrderItemInputDto[];
  idempotencyKey?: string;
  note?: string;
}

/** Registered POS terminal status (secret itself never reaches the client after registration). */
export interface CafeteriaPosDeviceStatus {
  registered: boolean;
  deviceUid: string | null;
  status: string | null;
  lastSeenAt: string | null;
}

export interface CafeteriaPosDeviceRegistration {
  registered: boolean;
  deviceUid: string;
  /** Shown exactly once at registration to configure the physical reader. */
  secret: string | null;
  alreadyRegistered: boolean;
}

export interface CafeteriaPosStudentOption {
  id: string;
  fullName: string | null;
  nameAr: string | null;
  studentCode: string;
  className: string | null;
  classNameAr: string | null;
}

/** Sale by tapped card UID or combobox-picked student; no device credentials. */
export interface CafeteriaPosCheckoutDto {
  studentId?: string;
  tagUid?: string;
  items: CafeteriaOrderItemInputDto[];
  idempotencyKey?: string;
}

export interface CafeteriaCartItem {
  item: CafeteriaItemEntity;
  quantity: number;
}

export interface CafeteriaPosCheckoutMutationVariables {
  payload: CafeteriaPosCheckoutDto;
}

export type CafeteriaItemsResponse = CafeteriaItemEntity[];
export type CafeteriaOrdersResponse = CafeteriaOrderEntity[];
export type CafeteriaOrderItemsResponse = CafeteriaOrderItemEntity[];
export type CafeteriaPaginatedResponse<T> = PaginatedResponse<T>;
