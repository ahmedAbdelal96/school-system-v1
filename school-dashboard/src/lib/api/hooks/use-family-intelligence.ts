import { useQuery } from '@tanstack/react-query';
import { adminParentsApi } from '../admin-parents';
import type { FamilyIntelligenceResponse } from '@/types/family-intelligence';

export const familyIntelligenceKeys = {
  all: ['family-intelligence'] as const,
  detail: (parentId: string) => [...familyIntelligenceKeys.all, parentId] as const,
};

export function useFamilyIntelligence(parentId: string, enabled = true) {
  return useQuery<FamilyIntelligenceResponse>({
    queryKey: familyIntelligenceKeys.detail(parentId),
    queryFn: () => adminParentsApi.getIntelligence(parentId).then((res) => res.data),
    enabled: Boolean(parentId) && enabled,
    staleTime: 60 * 1000, // 1 minute
  });
}
