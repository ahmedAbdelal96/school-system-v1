import { useQuery } from '@tanstack/react-query';
import { adminParentsApi } from '../admin-parents';
import type { ParentAdminQueryDto } from '@/types/admin-parents';

export const adminParentsKeys = {
  all: ['admin-parents'] as const,
  lists: () => [...adminParentsKeys.all, 'list'] as const,
  list: (filters: ParentAdminQueryDto) => [...adminParentsKeys.lists(), filters] as const,
};

export function useAdminParentsList(params?: ParentAdminQueryDto, enabled = true) {
  return useQuery({
    queryKey: adminParentsKeys.list(params || {}),
    queryFn: () => adminParentsApi.getAll(params).then((res) => res.data),
    enabled,
  });
}
