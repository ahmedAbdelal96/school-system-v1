import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { complaintsApi } from '../api/complaints-api';
import type {
  CreateComplaintPayload,
  QueryMyComplaintsParams,
  QueryComplaintsParams,
  ChangeComplaintStatusPayload,
  CreatePublicResponsePayload,
  CreateInternalNotePayload,
} from '../types/complaints';

export const complaintsKeys = {
  all: ['complaints'] as const,
  categories: () => [...complaintsKeys.all, 'categories'] as const,
  myList: (params?: QueryMyComplaintsParams) => [...complaintsKeys.all, 'myList', params] as const,
  myDetail: (id: string) => [...complaintsKeys.all, 'myDetail', id] as const,
  managementList: (params?: QueryComplaintsParams) => [...complaintsKeys.all, 'managementList', params] as const,
  managementDetail: (id: string) => [...complaintsKeys.all, 'managementDetail', id] as const,
};

// Hook: Get Categories
export function useComplaintCategories(enabled = true) {
  return useQuery({
    queryKey: complaintsKeys.categories(),
    queryFn: () => complaintsApi.getCategories().then((res) => res.data),
    enabled,
  });
}

// Hook: Get User's Own Complaints List
export function useMyComplaints(params?: QueryMyComplaintsParams, enabled = true) {
  return useQuery({
    queryKey: complaintsKeys.myList(params),
    queryFn: () => complaintsApi.getMyComplaints(params).then((res) => res.data),
    enabled,
  });
}

// Hook: Get User's Own Single Complaint
export function useMyComplaint(id: string, enabled = true) {
  return useQuery({
    queryKey: complaintsKeys.myDetail(id),
    queryFn: () => complaintsApi.getMyComplaint(id).then((res) => res.data),
    enabled: Boolean(id) && enabled,
  });
}

// Hook: Get Management Complaints List
export function useManagementComplaints(params?: QueryComplaintsParams, enabled = true) {
  return useQuery({
    queryKey: complaintsKeys.managementList(params),
    queryFn: () => complaintsApi.getManagementComplaints(params).then((res) => res.data),
    enabled,
  });
}

// Hook: Get Management Single Complaint Detail
export function useManagementComplaint(id: string, enabled = true) {
  return useQuery({
    queryKey: complaintsKeys.managementDetail(id),
    queryFn: () => complaintsApi.getManagementComplaint(id).then((res) => res.data),
    enabled: Boolean(id) && enabled,
  });
}

// Hook: Create Complaint Mutation
export function useCreateComplaint() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateComplaintPayload) => complaintsApi.createComplaint(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: complaintsKeys.all });
    },
  });
}

// Hook: Change Status Mutation
export function useChangeComplaintStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ChangeComplaintStatusPayload }) =>
      complaintsApi.changeStatus(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: complaintsKeys.all });
      queryClient.invalidateQueries({ queryKey: complaintsKeys.managementDetail(variables.id) });
    },
  });
}

// Hook: Add Public Response Mutation
export function useAddPublicResponse() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: CreatePublicResponsePayload }) =>
      complaintsApi.addPublicResponse(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: complaintsKeys.all });
      queryClient.invalidateQueries({ queryKey: complaintsKeys.managementDetail(variables.id) });
    },
  });
}

// Hook: Add Internal Note Mutation
export function useAddInternalNote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: CreateInternalNotePayload }) =>
      complaintsApi.addInternalNote(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: complaintsKeys.managementDetail(variables.id) });
    },
  });
}
