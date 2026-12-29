export interface FamilyIdentity {
  id: string;
  userId: string;
  fullName: string;
  nameAr?: string | null;
  email?: string | null;
  phone?: string | null;
  avatar?: string | null;
  relationship?: string | null;
  nationalId?: string | null;
  address?: string | null;
  status: 'VIP' | 'NORMAL' | 'AT_RISK';
  financialStanding: 'GOOD_STANDING' | 'PENDING' | 'OVERDUE' | 'DEFAULT';
  totalChildrenCount: number;
  activeChildrenCount: number;
}

export interface FamilyChildFinancial {
  billed: number;
  paid: number;
  outstanding: number;
  siblingDiscountAmount: number;
  siblingDiscountPercent: number;
}

export interface FamilyChildItem {
  id: string;
  studentId: string;
  studentCode: string;
  fullName: string;
  nameAr?: string | null;
  avatar?: string | null;
  gradeLevel: string;
  className: string;
  status: string;
  siblingRank: number;
  academicAverage: number;
  attendanceRate: number;
  financial: FamilyChildFinancial;
}

export interface FamilyAgingBuckets {
  current: number;
  days30To60: number;
  days60To90: number;
  days90Plus: number;
}

export interface FamilyInvoiceSummaryItem {
  id: string;
  invoiceNumber: string;
  studentName: string;
  studentCode?: string | null;
  title: string;
  totalAmount: number;
  paidAmount: number;
  balanceAmount: number;
  status: string;
  dueDate: string;
}

export interface FamilyPaymentSummaryItem {
  id: string;
  receiptNumber: string;
  studentName: string;
  studentCode?: string | null;
  amount: number;
  paymentDate: string;
  method: string;
}

export interface FamilyFinancialSummary {
  currency: string;
  totalBilled: number;
  totalPaid: number;
  totalOutstanding: number;
  totalSiblingDiscounts: number;
  totalWalletBalance: number;
  agingBuckets: FamilyAgingBuckets;
  invoices: FamilyInvoiceSummaryItem[];
  payments: FamilyPaymentSummaryItem[];
  isMasked?: boolean;
}

export interface FamilySiblingDiscountItem {
  adjustmentId: string;
  studentId: string;
  studentName: string;
  studentCode?: string | null;
  invoiceNumber: string;
  siblingRank: number;
  discountPercent: number;
  discountAmount: number;
  effectiveDate: string;
}

export interface FamilyRiskItem {
  id: string;
  domain: 'FINANCE' | 'ACADEMIC' | 'ATTENDANCE' | 'ADMINISTRATIVE' | 'ENGAGEMENT' | 'COMPLAINTS';
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  title: string;
  titleAr?: string;
  explanation: string;
  explanationAr?: string;
  ctaLabel?: string;
  ctaLabelAr?: string;
  ctaHref?: string;
}

export interface FamilyTimelineItem {
  id: string;
  category: 'FINANCE' | 'ACADEMIC' | 'ATTENDANCE' | 'ADMINISTRATIVE' | 'ENGAGEMENT' | 'EVENTS' | 'COMPLAINTS';
  title: string;
  titleAr?: string;
  description: string;
  descriptionAr?: string;
  timestamp: string;
  actorName?: string;
  metadata?: Record<string, any>;
}

export interface ParentEngagementScore {
  familyId: string;
  engagementScore: number;
  status: 'HIGH' | 'MEDIUM' | 'LOW';
  signals: string[];
  signalsAr?: string[];
}

export interface FamilyHealthDimension {
  key: string;
  label: string;
  labelAr?: string;
  score: number;
  maxScore: number;
  status: 'EXCELLENT' | 'GOOD' | 'NEEDS_ATTENTION' | 'CRITICAL';
}

export interface FamilyHealthRadar {
  dimensions: FamilyHealthDimension[];
  relationshipIndex: number;
}

export interface FamilyRetentionOpportunity {
  id: string;
  title: string;
  titleAr?: string;
  rationale: string;
  rationaleAr?: string;
  tier: 'VIP_RETENTION' | 'SIBLING_ENROLLMENT' | 'AMBASSADOR_PROGRAM';
  actionLabel: string;
  actionLabelAr?: string;
  actionUrl: string;
}

export interface FamilyIntelligenceResponse {
  family: FamilyIdentity;
  engagement: ParentEngagementScore;
  healthRadar: FamilyHealthRadar;
  opportunities: FamilyRetentionOpportunity[];
  children: FamilyChildItem[];
  financial: FamilyFinancialSummary;
  siblingDiscounts: FamilySiblingDiscountItem[];
  risks: FamilyRiskItem[];
  timeline: FamilyTimelineItem[];
}
