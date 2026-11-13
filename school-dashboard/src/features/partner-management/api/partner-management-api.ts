import httpClient from '@/lib/api/http-client';
import { API_ENDPOINTS } from '@/lib/api/config';
import type {
  PartnerItem,
  PartnerDetail,
  PartnerOffer,
  PartnerRedemption,
  PartnerSettlement,
  PartnerHistoryItem,
  PartnerDocument,
  CreatePartnerPayload,
  UpdatePartnerPayload,
  TransitionPartnerPayload,
  CreateOfferPayload,
  UpdateOfferPayload,
  RedemptionPayload,
  ReverseRedemptionPayload,
  SettlementCalculationPayload,
  SettlementPaymentPayload,
  SettlementReversalPayload,
  AddPartnerDocumentPayload,
  RedemptionValidationResult,
} from '../types/partner-management';

export const partnerManagementApi = {
  // ==================== PARTNERS ====================
  listPartners: (search?: string) =>
    httpClient.get<PartnerItem[]>(API_ENDPOINTS.partnerManagement.partnersList, {
      params: { search: search?.trim() || undefined },
    }),

  createPartner: (payload: CreatePartnerPayload) =>
    httpClient.post<PartnerDetail>(API_ENDPOINTS.partnerManagement.createPartner, payload),

  getPartner: (id: string) =>
    httpClient.get<PartnerDetail>(API_ENDPOINTS.partnerManagement.getPartner(id)),

  updatePartner: (id: string, payload: UpdatePartnerPayload) =>
    httpClient.patch<PartnerDetail>(API_ENDPOINTS.partnerManagement.updatePartner(id), payload),

  submitPartner: (id: string, payload?: TransitionPartnerPayload) =>
    httpClient.post<PartnerDetail>(API_ENDPOINTS.partnerManagement.submitPartner(id), payload || {}),

  approvePartner: (id: string, payload?: TransitionPartnerPayload) =>
    httpClient.post<PartnerDetail>(API_ENDPOINTS.partnerManagement.approvePartner(id), payload || {}),

  activatePartner: (id: string, payload?: TransitionPartnerPayload) =>
    httpClient.post<PartnerDetail>(API_ENDPOINTS.partnerManagement.activatePartner(id), payload || {}),

  suspendPartner: (id: string, payload?: TransitionPartnerPayload) =>
    httpClient.post<PartnerDetail>(API_ENDPOINTS.partnerManagement.suspendPartner(id), payload || {}),

  closePartner: (id: string, payload?: TransitionPartnerPayload) =>
    httpClient.post<PartnerDetail>(API_ENDPOINTS.partnerManagement.closePartner(id), payload || {}),

  getHistory: (id: string) =>
    httpClient.get<PartnerHistoryItem[]>(API_ENDPOINTS.partnerManagement.partnerHistory(id)),

  getDocuments: (id: string) =>
    httpClient.get<PartnerDocument[]>(API_ENDPOINTS.partnerManagement.partnerDocuments(id)),

  addDocument: (id: string, payload: AddPartnerDocumentPayload) =>
    httpClient.post<PartnerDocument>(API_ENDPOINTS.partnerManagement.addPartnerDocument(id), payload),

  removeDocument: (id: string, documentId: string) =>
    httpClient.delete<{ message: string }>(
      API_ENDPOINTS.partnerManagement.removePartnerDocument(id, documentId),
    ),

  // ==================== OFFERS ====================
  listOffers: (partnerId: string) =>
    httpClient.get<PartnerOffer[]>(API_ENDPOINTS.partnerManagement.partnerOffers(partnerId)),

  createOffer: (partnerId: string, payload: CreateOfferPayload) =>
    httpClient.post<PartnerOffer>(API_ENDPOINTS.partnerManagement.createOffer(partnerId), payload),

  getOffer: (id: string) =>
    httpClient.get<PartnerOffer>(API_ENDPOINTS.partnerManagement.getOffer(id)),

  updateOffer: (id: string, payload: UpdateOfferPayload) =>
    httpClient.patch<PartnerOffer>(API_ENDPOINTS.partnerManagement.updateOffer(id), payload),

  submitOffer: (id: string) =>
    httpClient.post<PartnerOffer>(API_ENDPOINTS.partnerManagement.submitOffer(id), {}),

  approveOffer: (id: string) =>
    httpClient.post<PartnerOffer>(API_ENDPOINTS.partnerManagement.approveOffer(id), {}),

  activateOffer: (id: string) =>
    httpClient.post<PartnerOffer>(API_ENDPOINTS.partnerManagement.activateOffer(id), {}),

  suspendOffer: (id: string) =>
    httpClient.post<PartnerOffer>(API_ENDPOINTS.partnerManagement.suspendOffer(id), {}),

  getAvailableOffers: () =>
    httpClient.get<PartnerOffer[]>(API_ENDPOINTS.partnerManagement.availableOffers),

  // ==================== REDEMPTIONS ====================
  validateRedemption: (offerId: string, payload: RedemptionPayload) =>
    httpClient.post<RedemptionValidationResult>(
      API_ENDPOINTS.partnerManagement.validateRedemption(offerId),
      payload,
    ),

  redeemOffer: (offerId: string, payload: RedemptionPayload) =>
    httpClient.post<PartnerRedemption>(
      API_ENDPOINTS.partnerManagement.redeemOffer(offerId),
      payload,
    ),

  listRedemptions: () =>
    httpClient.get<PartnerRedemption[]>(API_ENDPOINTS.partnerManagement.redemptionsList),

  getRedemption: (id: string) =>
    httpClient.get<PartnerRedemption>(API_ENDPOINTS.partnerManagement.getRedemption(id)),

  reverseRedemption: (id: string, payload: ReverseRedemptionPayload) =>
    httpClient.post<PartnerRedemption>(
      API_ENDPOINTS.partnerManagement.reverseRedemption(id),
      payload,
    ),

  // ==================== SETTLEMENTS ====================
  listSettlements: () =>
    httpClient.get<PartnerSettlement[]>(API_ENDPOINTS.partnerManagement.settlementsList),

  calculateSettlement: (payload: SettlementCalculationPayload) =>
    httpClient.post<PartnerSettlement>(
      API_ENDPOINTS.partnerManagement.calculateSettlement,
      payload,
    ),

  getSettlement: (id: string) =>
    httpClient.get<PartnerSettlement>(API_ENDPOINTS.partnerManagement.getSettlement(id)),

  approveSettlement: (id: string) =>
    httpClient.post<PartnerSettlement>(
      API_ENDPOINTS.partnerManagement.approveSettlement(id),
      {},
    ),

  paySettlement: (id: string, payload: SettlementPaymentPayload) =>
    httpClient.post<PartnerSettlement>(
      API_ENDPOINTS.partnerManagement.paySettlement(id),
      payload,
    ),

  reverseSettlement: (id: string, payload: SettlementReversalPayload) =>
    httpClient.post<PartnerSettlement>(
      API_ENDPOINTS.partnerManagement.reverseSettlement(id),
      payload,
    ),
};
