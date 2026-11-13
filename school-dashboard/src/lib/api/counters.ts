import httpClient from './http-client';

export interface ModuleCountersSummary {
  module: string;
  scope: string;
  counters: Record<string, number>;
  updatedAt: string | null;
}

const BASE_URL = '/counters';

export const countersApi = {
  getSummary: (moduleName: string, scope = 'list') =>
    httpClient.get<ModuleCountersSummary>(
      `${BASE_URL}/${encodeURIComponent(moduleName)}/summary`,
      { params: { scope } },
    ),
};

