import httpClient from "./http-client";

export type SchoolSetupStep =
  "identity" | "calendar" | "structure" | "grading" | "modules" | "review";

export interface SchoolSetupSnapshot {
  status: string;
  ready: boolean;
  operationalReadiness: {
    readyToday: boolean;
    status: string;
    blockers: string[];
    recommendedActions: string[];
  };
  completedSteps: SchoolSetupStep[];
  requiredSteps: string[];
  checks: Record<string, boolean>;
  currencyLocked?: boolean;
  school: Record<string, unknown>;
  settings: Record<string, unknown> | null;
  currentAcademicYear: { id: string; name: string } | null;
  currentTerm: { id: string; name: string } | null;
  configuredAcademicYear?: { id: string; name: string } | null;
  configuredActiveTerms?: Array<{ id: string; name: string }>;
  counts: Record<string, number>;
}

export const schoolSetupApi = {
  get: (schoolId: string) =>
    httpClient.get<SchoolSetupSnapshot>(`/schools/${schoolId}/setup`),
  save: (
    schoolId: string,
    step: SchoolSetupStep,
    data: Record<string, unknown>,
  ) =>
    httpClient.patch<SchoolSetupSnapshot>(
      `/schools/${schoolId}/setup/progress`,
      { step, data },
    ),
  complete: (schoolId: string) =>
    httpClient.post<SchoolSetupSnapshot>(
      `/schools/${schoolId}/setup/complete`,
      {},
    ),
};
