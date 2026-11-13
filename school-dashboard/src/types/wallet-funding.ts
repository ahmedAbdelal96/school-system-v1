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
  id: string;
  schoolId: string;
  studentId: string;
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

export interface StudentWalletStatsResponse {
  success: boolean;
  data: StudentWalletStatsEntity;
  message?: string;
}

export interface StudentWalletStatsEntity {
  studentId: string;
  studentName: string;
  attendance?: {
    totalDays: number;
    presentDays: number;
    absentDays: number;
    lateDays: number;
    excusedAbsences: number;
    unexcusedAbsences: number;
    attendancePercentage: number;
  };
  academic?: {
    totalExams: number;
    averageGrade: number | null;
    highestGrade: number | null;
    lowestGrade: number | null;
    gradePointAverage: number | null;
    rank: number | null;
    totalStudentsInGrade: number;
  };
  financial: {
    currency: string;
    totalFees: number;
    paidFees: number;
    pendingFees: number;
    overdueFees: number;
    walletBalance: number;
    totalTransactions: number;
  };
  behavior?: {
    totalNotes: number;
    positiveNotes: number;
    negativeNotes: number;
    warnings: number;
    suspensions: number;
    achievements: number;
  };
  activities?: {
    totalActivities: number;
    activeEnrollments: number;
    completedActivities: number;
    participationRate: number;
  };
  parentEngagement?: {
    linkedParents: number;
    parentMeetings: number;
    lastParentContact: string | null;
  };
}
