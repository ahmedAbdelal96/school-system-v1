export type PartnerStatus =
  | 'PROSPECT'
  | 'ONBOARDING'
  | 'PENDING_APPROVAL'
  | 'SUBMITTED'
  | 'APPROVED'
  | 'ACTIVATED'
  | 'ACTIVE'
  | 'SUSPENDED'
  | 'CLOSING'
  | 'CLOSED'
  | 'REJECTED';

export type PartnerBenefitModel = 'PERCENTAGE' | 'FIXED_AMOUNT' | 'NON_MONETARY';

export type PartnerFinancialDirection = 'SCHOOL_TO_PARTNER' | 'PARTNER_TO_SCHOOL' | 'NONE';

export type PartnerAudience = 'STUDENT' | 'PARENT' | 'STAFF';

export type PartnerRedemptionChannel = 'IN_PERSON' | 'ONLINE' | 'NFC' | 'MOBILE_APP';

export type PartnerOfferStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'ACTIVE'
  | 'SUSPENDED'
  | 'EXPIRED'
  | 'REJECTED';

export type PartnerRedemptionStatus = 'CONFIRMED' | 'REVERSED' | 'CANCELLED';

export type PartnerSettlementStatus =
  | 'OPEN'
  | 'CALCULATED'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'DISPUTED'
  | 'PAID'
  | 'CANCELLED'
  | 'REVERSED';

export type PartnerObligationStatus = 'OPEN' | 'SETTLED' | 'ADJUSTED' | 'REVERSED' | 'CANCELLED';

export interface PartnerPrimaryContact {
  name?: string;
  email?: string;
  phone?: string;
}

export interface PartnerItem {
  id: string;
  schoolId: string;
  businessName: string;
  legalName?: string | null;
  displayName: string;
  businessType: string;
  partnerType?: string | null;
  primaryContactName?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  description?: string | null;
  address?: string | null;
  website?: string | null;
  status: PartnerStatus;
  createdBy?: string | null;
  updatedBy?: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: {
    offers?: number;
    documents?: number;
    settlements?: number;
  };
  offersCount?: number;
  openSettlementCount?: number;
}

export interface PartnerDetail extends PartnerItem {
  offers?: PartnerOffer[];
  documents?: PartnerDocument[];
  history?: PartnerHistoryItem[];
  settlements?: PartnerSettlement[];
}

export interface PartnerOffer {
  id: string;
  schoolId: string;
  partnerId: string;
  title: string;
  titleAr?: string | null;
  description: string;
  benefitModel: PartnerBenefitModel;
  benefitValue?: number | null;
  financialDirection: PartnerFinancialDirection;
  validFrom: string;
  validUntil: string;
  maxRedemptions?: number | null;
  currentRedemptions?: number;
  termsConditions?: string | null;
  status: PartnerOfferStatus;
  createdBy?: string | null;
  createdAt: string;
  updatedAt: string;
  partner?: PartnerItem;
}

export interface PartnerRedemptionSubject {
  type: PartnerAudience;
  id: string;
  displayName: string;
}

export interface PartnerRedemptionBenefitSnapshot {
  model: PartnerBenefitModel;
  value: string | number;
}

export interface PartnerRedemption {
  id: string;
  schoolId: string;
  partnerId: string;
  offerId: string;
  subjectId: string;
  audience: PartnerAudience;
  channel?: PartnerRedemptionChannel | null;
  status: PartnerRedemptionStatus;
  grossAmount?: number | null;
  benefitAmount?: number | null;
  currency: string;
  idempotencyKey?: string | null;
  redeemedAt: string;
  reversedAt?: string | null;
  reversalReason?: string | null;
  notes?: string | null;
  reversible?: boolean;
  partner?: PartnerItem;
  offer?: PartnerOffer;
  subjectDisplayName?: string;
}

export interface PartnerSettlementLine {
  id: string;
  settlementId: string;
  obligationId: string;
  amount: number;
  obligation?: {
    id: string;
    amount: number;
    direction: PartnerFinancialDirection;
    status: PartnerObligationStatus;
    redemptionId?: string | null;
  };
}

export interface PartnerSettlement {
  id: string;
  schoolId: string;
  partnerId: string;
  periodStart: string;
  periodEnd: string;
  direction: PartnerFinancialDirection;
  totalAmount: number;
  currency: string;
  status: PartnerSettlementStatus;
  approvedBy?: string | null;
  approvedAt?: string | null;
  paidAt?: string | null;
  paidBy?: string | null;
  paymentReference?: string | null;
  failureReason?: string | null;
  ledgerJournalId?: string;
  reversedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  partner?: PartnerItem;
  lines?: PartnerSettlementLine[];
}

export interface PartnerHistoryItem {
  id: string;
  schoolId: string;
  partnerId: string;
  eventType: string;
  summary: string;
  oldValue?: any;
  newValue?: any;
  performedByUserId: string;
  createdAt: string;
  performer?: {
    id: string;
    fullName: string;
    nameAr?: string | null;
  };
}

export interface PartnerDocumentUpload {
  id: string;
  originalName: string;
  url: string;
  mimeType: string;
  size: number;
}

export interface PartnerDocument {
  id: string;
  schoolId: string;
  partnerId: string;
  uploadId: string;
  documentType: string;
  createdAt: string;
  upload?: PartnerDocumentUpload;
}

// Payloads DTOs
export interface CreatePartnerPayload {
  businessName: string;
  legalName?: string;
  displayName?: string;
  businessType: string;
  primaryContactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  description?: string;
  address?: string;
  website?: string;
}

export interface UpdatePartnerPayload extends Partial<CreatePartnerPayload> {}

export interface TransitionPartnerPayload {
  reason?: string;
}

export interface CreateOfferPayload {
  title: string;
  titleAr?: string;
  description: string;
  benefitModel: PartnerBenefitModel;
  benefitValue?: number;
  financialDirection: PartnerFinancialDirection;
  validFrom: string;
  validUntil: string;
  maxRedemptions?: number;
  termsConditions?: string;
}

export interface UpdateOfferPayload extends Partial<CreateOfferPayload> {}

export interface RedemptionPayload {
  audience: PartnerAudience;
  subjectId: string;
  idempotencyKey: string;
  channel?: PartnerRedemptionChannel;
  grossAmount?: number;
  notes?: string;
}

export interface ReverseRedemptionPayload {
  reason: string;
}

export interface SettlementCalculationPayload {
  partnerId: string;
  direction: PartnerFinancialDirection;
  periodStart: string;
  periodEnd: string;
}

export interface SettlementPaymentPayload {
  paymentReference: string;
}

export interface SettlementReversalPayload {
  reason: string;
}

export interface AddPartnerDocumentPayload {
  uploadId: string;
  documentType: string;
}

export interface RedemptionValidationResult {
  valid: boolean;
  offerId: string;
  audience: PartnerAudience;
  subjectId: string;
  eligible?: boolean;
  benefitModel?: PartnerBenefitModel;
  benefitValue?: number;
  calculatedDiscount?: number;
  currency?: string;
  financialDirection?: PartnerFinancialDirection;
  reason?: string;
}
