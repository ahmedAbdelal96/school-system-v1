import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { partnerManagementApi } from '../api/partner-management-api';
import type {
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
} from '../types/partner-management';

export const partnerManagementKeys = {
  all: ['partner-management'] as const,
  partners: (search?: string) => [...partnerManagementKeys.all, 'partners', search] as const,
  partner: (id: string) => [...partnerManagementKeys.all, 'partner', id] as const,
  history: (id: string) => [...partnerManagementKeys.all, 'history', id] as const,
  documents: (id: string) => [...partnerManagementKeys.all, 'documents', id] as const,
  offers: (partnerId: string) => [...partnerManagementKeys.all, 'offers', partnerId] as const,
  offer: (id: string) => [...partnerManagementKeys.all, 'offer', id] as const,
  availableOffers: () => [...partnerManagementKeys.all, 'availableOffers'] as const,
  redemptions: () => [...partnerManagementKeys.all, 'redemptions'] as const,
  redemption: (id: string) => [...partnerManagementKeys.all, 'redemption', id] as const,
  settlements: () => [...partnerManagementKeys.all, 'settlements'] as const,
  settlement: (id: string) => [...partnerManagementKeys.all, 'settlement', id] as const,
};

// ==================== PARTNER HOOKS ====================
export function usePartners(search?: string, enabled = true) {
  return useQuery({
    queryKey: partnerManagementKeys.partners(search),
    queryFn: () => partnerManagementApi.listPartners(search).then((res) => res.data),
    enabled,
  });
}

export function usePartner(id: string, enabled = true) {
  return useQuery({
    queryKey: partnerManagementKeys.partner(id),
    queryFn: () => partnerManagementApi.getPartner(id).then((res) => res.data),
    enabled: Boolean(id) && enabled,
  });
}

export function usePartnerHistory(id: string, enabled = true) {
  return useQuery({
    queryKey: partnerManagementKeys.history(id),
    queryFn: () => partnerManagementApi.getHistory(id).then((res) => res.data),
    enabled: Boolean(id) && enabled,
  });
}

export function usePartnerDocuments(id: string, enabled = true) {
  return useQuery({
    queryKey: partnerManagementKeys.documents(id),
    queryFn: () => partnerManagementApi.getDocuments(id).then((res) => res.data),
    enabled: Boolean(id) && enabled,
  });
}

export function useCreatePartner() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreatePartnerPayload) => partnerManagementApi.createPartner(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: partnerManagementKeys.all });
    },
  });
}

export function useUpdatePartner() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdatePartnerPayload }) =>
      partnerManagementApi.updatePartner(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: partnerManagementKeys.all });
      queryClient.invalidateQueries({ queryKey: partnerManagementKeys.partner(variables.id) });
    },
  });
}

export function useTransitionPartner() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      action,
      payload,
    }: {
      id: string;
      action: 'submit' | 'approve' | 'activate' | 'suspend' | 'close';
      payload?: TransitionPartnerPayload;
    }) => {
      switch (action) {
        case 'submit':
          return partnerManagementApi.submitPartner(id, payload);
        case 'approve':
          return partnerManagementApi.approvePartner(id, payload);
        case 'activate':
          return partnerManagementApi.activatePartner(id, payload);
        case 'suspend':
          return partnerManagementApi.suspendPartner(id, payload);
        case 'close':
          return partnerManagementApi.closePartner(id, payload);
      }
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: partnerManagementKeys.all });
      queryClient.invalidateQueries({ queryKey: partnerManagementKeys.partner(variables.id) });
      queryClient.invalidateQueries({ queryKey: partnerManagementKeys.history(variables.id) });
    },
  });
}

export function useAddPartnerDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: AddPartnerDocumentPayload }) =>
      partnerManagementApi.addDocument(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: partnerManagementKeys.documents(variables.id) });
      queryClient.invalidateQueries({ queryKey: partnerManagementKeys.partner(variables.id) });
    },
  });
}

export function useRemovePartnerDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, documentId }: { id: string; documentId: string }) =>
      partnerManagementApi.removeDocument(id, documentId),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: partnerManagementKeys.documents(variables.id) });
      queryClient.invalidateQueries({ queryKey: partnerManagementKeys.partner(variables.id) });
    },
  });
}

// ==================== OFFER HOOKS ====================
export function usePartnerOffers(partnerId: string, enabled = true) {
  return useQuery({
    queryKey: partnerManagementKeys.offers(partnerId),
    queryFn: () => partnerManagementApi.listOffers(partnerId).then((res) => res.data),
    enabled: Boolean(partnerId) && enabled,
  });
}

export function usePartnerOffer(id: string, enabled = true) {
  return useQuery({
    queryKey: partnerManagementKeys.offer(id),
    queryFn: () => partnerManagementApi.getOffer(id).then((res) => res.data),
    enabled: Boolean(id) && enabled,
  });
}

export function useAvailableOffers(enabled = true) {
  return useQuery({
    queryKey: partnerManagementKeys.availableOffers(),
    queryFn: () => partnerManagementApi.getAvailableOffers().then((res) => res.data),
    enabled,
  });
}

export function useCreateOffer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ partnerId, payload }: { partnerId: string; payload: CreateOfferPayload }) =>
      partnerManagementApi.createOffer(partnerId, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: partnerManagementKeys.offers(variables.partnerId) });
      queryClient.invalidateQueries({ queryKey: partnerManagementKeys.partner(variables.partnerId) });
    },
  });
}

export function useUpdateOffer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateOfferPayload }) =>
      partnerManagementApi.updateOffer(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: partnerManagementKeys.all });
      queryClient.invalidateQueries({ queryKey: partnerManagementKeys.offer(variables.id) });
    },
  });
}

export function useTransitionOffer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      action,
    }: {
      id: string;
      action: 'submit' | 'approve' | 'activate' | 'suspend';
    }) => {
      switch (action) {
        case 'submit':
          return partnerManagementApi.submitOffer(id);
        case 'approve':
          return partnerManagementApi.approveOffer(id);
        case 'activate':
          return partnerManagementApi.activateOffer(id);
        case 'suspend':
          return partnerManagementApi.suspendOffer(id);
      }
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: partnerManagementKeys.all });
      queryClient.invalidateQueries({ queryKey: partnerManagementKeys.offer(variables.id) });
    },
  });
}

// ==================== REDEMPTION HOOKS ====================
export function useRedemptions(enabled = true) {
  return useQuery({
    queryKey: partnerManagementKeys.redemptions(),
    queryFn: () => partnerManagementApi.listRedemptions().then((res) => res.data),
    enabled,
  });
}

export function useRedemption(id: string, enabled = true) {
  return useQuery({
    queryKey: partnerManagementKeys.redemption(id),
    queryFn: () => partnerManagementApi.getRedemption(id).then((res) => res.data),
    enabled: Boolean(id) && enabled,
  });
}

export function useValidateRedemption() {
  return useMutation({
    mutationFn: ({ offerId, payload }: { offerId: string; payload: RedemptionPayload }) =>
      partnerManagementApi.validateRedemption(offerId, payload).then((res) => res.data),
  });
}

export function useRedeemOffer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ offerId, payload }: { offerId: string; payload: RedemptionPayload }) =>
      partnerManagementApi.redeemOffer(offerId, payload).then((res) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: partnerManagementKeys.all });
    },
  });
}

export function useReverseRedemption() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ReverseRedemptionPayload }) =>
      partnerManagementApi.reverseRedemption(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: partnerManagementKeys.all });
      queryClient.invalidateQueries({ queryKey: partnerManagementKeys.redemption(variables.id) });
    },
  });
}

// ==================== SETTLEMENT HOOKS ====================
export function useSettlements(enabled = true) {
  return useQuery({
    queryKey: partnerManagementKeys.settlements(),
    queryFn: () => partnerManagementApi.listSettlements().then((res) => res.data),
    enabled,
  });
}

export function useSettlement(id: string, enabled = true) {
  return useQuery({
    queryKey: partnerManagementKeys.settlement(id),
    queryFn: () => partnerManagementApi.getSettlement(id).then((res) => res.data),
    enabled: Boolean(id) && enabled,
  });
}

export function useCalculateSettlement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: SettlementCalculationPayload) =>
      partnerManagementApi.calculateSettlement(payload).then((res) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: partnerManagementKeys.settlements() });
    },
  });
}

export function useApproveSettlement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => partnerManagementApi.approveSettlement(id).then((res) => res.data),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: partnerManagementKeys.settlement(id) });
      queryClient.invalidateQueries({ queryKey: partnerManagementKeys.settlements() });
    },
  });
}

export function usePaySettlement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: SettlementPaymentPayload }) =>
      partnerManagementApi.paySettlement(id, payload).then((res) => res.data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: partnerManagementKeys.settlement(variables.id) });
      queryClient.invalidateQueries({ queryKey: partnerManagementKeys.settlements() });
      queryClient.invalidateQueries({ queryKey: partnerManagementKeys.all });
    },
  });
}

export function useReverseSettlement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: SettlementReversalPayload }) =>
      partnerManagementApi.reverseSettlement(id, payload).then((res) => res.data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: partnerManagementKeys.settlement(variables.id) });
      queryClient.invalidateQueries({ queryKey: partnerManagementKeys.settlements() });
      queryClient.invalidateQueries({ queryKey: partnerManagementKeys.all });
    },
  });
}
