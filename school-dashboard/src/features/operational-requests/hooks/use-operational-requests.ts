import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { operationalRequestsApi } from '../api/operational-requests-api';
import type {
  EarlyLeavePayload,
  ParentAbsencePayload,
  RequestListParams,
  StaffRequestPayload,
} from '../types/operational-requests';

export const operationalRequestKeys = {
  all: ['operational-requests'] as const,
  parent: (params?: RequestListParams) => [...operationalRequestKeys.all, 'parent', params] as const,
  staff: (params?: RequestListParams) => [...operationalRequestKeys.all, 'staff', params] as const,
  management: (params?: RequestListParams) => [...operationalRequestKeys.all, 'management', params] as const,
};

export function useParentRequests(params?: RequestListParams) {
  return useQuery({ queryKey: operationalRequestKeys.parent(params), queryFn: () => operationalRequestsApi.getParentRequests(params) });
}

export function useStaffRequests(params?: RequestListParams) {
  return useQuery({ queryKey: operationalRequestKeys.staff(params), queryFn: () => operationalRequestsApi.getStaffRequests(params) });
}

export function useManagementRequests(params?: RequestListParams) {
  return useQuery({ queryKey: operationalRequestKeys.management(params), queryFn: () => operationalRequestsApi.getManagementRequests(params) });
}

export function useParentRequestMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: operationalRequestKeys.all });
  return {
    createAbsence: useMutation({ mutationFn: ({ studentId, payload }: { studentId: string; payload: ParentAbsencePayload }) => operationalRequestsApi.createParentAbsence(studentId, payload), onSuccess: invalidate }),
    createEarlyLeave: useMutation({ mutationFn: ({ studentId, payload }: { studentId: string; payload: EarlyLeavePayload }) => operationalRequestsApi.createEarlyLeave(studentId, payload), onSuccess: invalidate }),
    cancel: useMutation({ mutationFn: ({ id, reason }: { id: string; reason?: string }) => operationalRequestsApi.cancelParent(id, reason), onSuccess: invalidate }),
  };
}

export function useStaffRequestMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: operationalRequestKeys.all });
  return {
    create: useMutation({ mutationFn: (payload: StaffRequestPayload) => operationalRequestsApi.createStaffRequest(payload), onSuccess: invalidate }),
    cancel: useMutation({ mutationFn: ({ id, reason }: { id: string; reason?: string }) => operationalRequestsApi.cancelStaff(id, reason), onSuccess: invalidate }),
  };
}

export function useManagementRequestMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: operationalRequestKeys.all });
  return {
    approve: useMutation({ mutationFn: ({ id, comment }: { id: string; comment?: string }) => operationalRequestsApi.approve(id, comment), onSuccess: invalidate }),
    reject: useMutation({ mutationFn: ({ id, comment }: { id: string; comment: string }) => operationalRequestsApi.reject(id, comment), onSuccess: invalidate }),
  };
}
