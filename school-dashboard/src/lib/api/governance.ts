/**
 * Operational Governance & Audit Intelligence API Client
 */

import httpClient from './http-client';
import type {
  OperationalEvent,
  RecordOperationalEventDto,
  SLAComplianceReport,
  DecisionContext,
  GovernanceReportsResponse,
  AuditSearchResult,
  EntityHistoryResponse,
} from '@/types/governance';

const GOVERNANCE_URL = '/governance';

export const governanceApi = {
  getEvents: (params?: { entityType?: string; entityId?: string; eventType?: string }) =>
    httpClient.get<OperationalEvent[]>(`${GOVERNANCE_URL}/events`, { params }),

  recordEvent: (data: RecordOperationalEventDto) =>
    httpClient.post<OperationalEvent>(`${GOVERNANCE_URL}/events`, data),

  getSLAReport: () =>
    httpClient.get<SLAComplianceReport>(`${GOVERNANCE_URL}/sla`),

  getDecisions: (entityId?: string) =>
    httpClient.get<DecisionContext[]>(`${GOVERNANCE_URL}/decisions`, {
      params: { entityId },
    }),

  getReports: () =>
    httpClient.get<GovernanceReportsResponse>(`${GOVERNANCE_URL}/reports`),

  searchAudit: (q: string) =>
    httpClient.get<AuditSearchResult[]>(`${GOVERNANCE_URL}/search`, {
      params: { q },
    }),

  getEntityHistory: (id: string) =>
    httpClient.get<EntityHistoryResponse>(`${GOVERNANCE_URL}/entity/${id}/history`),
};
