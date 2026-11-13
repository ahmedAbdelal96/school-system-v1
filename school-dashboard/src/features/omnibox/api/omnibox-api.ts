import httpClient from '@/lib/api/http-client';
import { OmniboxServerResponse } from '../types/omnibox';

export const omniboxApi = {
  search: (query: string) =>
    httpClient.get<{ success: boolean; data: OmniboxServerResponse }>('/dashboard/omnibox', {
      params: { q: query },
    }),
};
