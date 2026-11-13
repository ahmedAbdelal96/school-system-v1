/**
 * Auth Types
 * Generated based on backend DTOs from nestjs-school-api-v1/src/modules/auth/dto/
 */

import { AuthUser } from './school';

// ============================================
// DTOs
// ============================================

export interface LoginDto {
  email: string;
  password: string;
  deviceInfo?: string;
  ipAddress?: string;
}

export interface RefreshTokenDto {
  refreshToken: string;
}

export interface ForceChangePasswordDto {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface ForceChangePasswordResponse {
  status: string;
  message: string;
  accessToken?: string;
  refreshToken?: string;
  expiresIn?: string;
  refreshExpiresIn?: string;
}

export interface SwitchPersonaDto {
  persona: string;
}

// ============================================
// RESPONSES
// ============================================

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export interface MeResponse {
  user: AuthUser;
}

export interface SessionResponse {
  sessions: AuthSession[];
}

export interface AuthSession {
  id: string;
  userId: string;
  deviceInfo: string;
  ipAddress: string;
  lastActive: string;
  isCurrent: boolean;
  createdAt: string;
}

export interface HealthResponse {
  status: string;
  timestamp: string;
}
