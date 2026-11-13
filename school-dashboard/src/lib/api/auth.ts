/**
 * Auth API Client
 * Endpoints from nestjs-school-api-v1/src/modules/auth/auth.controller.ts
 */

import httpClient from './http-client';
import type {
  LoginDto,
  RefreshTokenDto,
  ForceChangePasswordDto,
  ForceChangePasswordResponse,
  SwitchPersonaDto,
  AuthResponse,
  MeResponse,
  SessionResponse,
  HealthResponse
} from '@/types/auth';

const BASE_URL = '/auth';

export const authApi = {
  // Login
  login: (data: LoginDto) =>
    httpClient.post<AuthResponse>(`${BASE_URL}/login`, data),

  // Refresh Token
  refresh: (data: RefreshTokenDto) =>
    httpClient.post<AuthResponse>(`${BASE_URL}/refresh`, data),

  // Logout (Current Session)
  logout: (refreshToken?: string) =>
    httpClient.post(`${BASE_URL}/logout`, { refreshToken }),

  // Revoke All Sessions
  revokeAll: () =>
    httpClient.post(`${BASE_URL}/revoke-all`),

  // Force Change Password
  forceChangePassword: (data: ForceChangePasswordDto) =>
    httpClient.post<ForceChangePasswordResponse>(`${BASE_URL}/force-change-password`, data),

  // Get Current Auth Context
  me: () =>
    httpClient.get<MeResponse>(`${BASE_URL}/me`),

  // Switch Persona
  switchPersona: (data: SwitchPersonaDto) =>
    httpClient.post(`${BASE_URL}/switch-persona`, data),

  // Get Active Sessions
  getSessions: () =>
    httpClient.get<SessionResponse>(`${BASE_URL}/sessions`),

  // Terminate Session
  terminateSession: (sessionId: string) =>
    httpClient.delete(`${BASE_URL}/sessions/${sessionId}`),

  // Health Check
  health: () =>
    httpClient.get<HealthResponse>(`${BASE_URL}/health`),
};
