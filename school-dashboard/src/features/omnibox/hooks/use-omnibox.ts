'use client';

import { useQuery } from '@tanstack/react-query';
import { useState, useEffect } from 'react';
import { omniboxApi } from '../api/omnibox-api';
import { OmniboxServerResponse } from '../types/omnibox';
import { useMe } from '@/lib/api/hooks/use-auth';

export function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debouncedValue;
}

export function useOmniboxSearch(query: string) {
  const debouncedQuery = useDebounce(query.trim(), 300);
  const user = useMe().data?.user;
  const roles = user?.roles?.map((role) => role.toUpperCase()) ?? [];
  const canSearch = roles.some((role) => ['ADMIN', 'MANAGER', 'SUPERADMIN', 'ITSUPPORT'].includes(role));
  const scope = user ? `${user.id}:${user.schoolId ?? 'global'}:${roles.slice().sort().join(',')}:${(user.permissions ?? []).slice().sort().join(',')}` : 'anonymous';

  return useQuery<OmniboxServerResponse>({
    queryKey: ['omnibox-search', scope, debouncedQuery],
    queryFn: async () => {
      if (debouncedQuery.length < 2) {
        return {
          students: [],
          teachers: [],
          parents: [],
          classes: [],
          invoices: [],
        };
      }
      const res = await omniboxApi.search(debouncedQuery);
      return res.data?.data || (res.data as any) || {
        students: [],
        teachers: [],
        parents: [],
        classes: [],
        invoices: [],
      };
    },
    enabled: Boolean(user) && canSearch && debouncedQuery.length >= 2,
    staleTime: 1000 * 30, // 30 seconds
  });
}
