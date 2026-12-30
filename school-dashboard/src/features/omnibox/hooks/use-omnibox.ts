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

/**
 * Roles the backend allows into unified search. The backend stays the
 * authority: a role it rejects gets a 403, which the modal shows as an
 * honest no-permission state instead of silent empty results.
 */
export const OMNIBOX_ROLES = [
  'ADMIN',
  'MANAGER',
  'SUPERADMIN',
  'ITSUPPORT',
  'ACCOUNTANT',
  'LIBRARIAN',
  'NURSE',
  'COUNSELOR',
  'RECEPTIONIST',
  'HR',
  'AUDITOR',
  'SUPERVISOR',
];

const EMPTY_RESULTS: OmniboxServerResponse = {
  students: [],
  teachers: [],
  parents: [],
  classes: [],
  invoices: [],
};

export function useOmniboxSearch(query: string) {
  const debouncedQuery = useDebounce(query.trim(), 300);
  const user = useMe().data?.user;
  const roles = user?.roles?.map((role) => role.toUpperCase()) ?? [];
  const canSearch = roles.some((role) => OMNIBOX_ROLES.includes(role));
  const scope = user ? `${user.id}:${user.schoolId ?? 'global'}:${roles.slice().sort().join(',')}:${(user.permissions ?? []).slice().sort().join(',')}` : 'anonymous';

  return useQuery<OmniboxServerResponse>({
    queryKey: ['omnibox-search', scope, debouncedQuery],
    queryFn: async () => {
      if (debouncedQuery.length < 2) {
        return EMPTY_RESULTS;
      }
      const res = await omniboxApi.search(debouncedQuery);
      return res.data?.data || (res.data as any) || EMPTY_RESULTS;
    },
    enabled: Boolean(user) && canSearch && debouncedQuery.length >= 2,
    staleTime: 1000 * 30, // 30 seconds
    retry: false,
  });
}
