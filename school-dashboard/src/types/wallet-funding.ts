export type WalletTopUpIntentStatus =
  | 'Pending'
  | 'AwaitingPayment'
  | 'PaymentPending'
  | 'Paid'
  | 'Confirmed'
  | 'Failed'
  | 'Cancelled'
  | 'Expired';

export interface CreateWalletTopUpIntentDto {
  studentId: string;
  amount: number;
  currency?: string;
  idempotencyKey?: string;
}

export interface WalletTopUpIntentEntity {
  studentName?: string | null;
  reviewNote?: string | null;
  id: string;
  schoolId: string;
  studentId: string;
  studentCode?: string | null;
  parentUserId: string;
  amount: string;
  currency: string;
  status: WalletTopUpIntentStatus | string;
  provider?: string | null;
  providerOrderId?: string | null;
  providerPaymentKey?: string | null;
  providerReference?: string | null;
  checkoutUrl?: string | null;
  idempotencyKey?: string | null;
  metadata?: unknown;
  expiresAt?: string | null;
  confirmedAt?: string | null;
  failedAt?: string | null;
  cancelledAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface WalletTopUpPaymentEntity {
  intentId: string;
  status: string;
  provider: string;
  providerOrderId?: string | null;
  checkoutUrl?: string | null;
  expiresAt?: string | null;
  providerReference?: string | null;
}

export interface StudentWalletStatsEntity {
  studentId: string;
  studentCode?: string | null;
  currency: string;
  balance: string;
  totalTransactions: number;
}
