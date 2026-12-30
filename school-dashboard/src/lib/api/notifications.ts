/**
 * Notifications API Client
 * Endpoints from: nestjs-school-api-v1/src/modules/notifications/notifications.controller.ts
 * Access:
 *   - User endpoints (GET, mark read, delete): all roles
 *   - Admin endpoints (send, templates): Superadmin, ITSupport, Admin
 */

import httpClient from './http-client';
import type {
  NotificationEntity,
  NotificationListResponse,
  NotificationTemplateEntity,
  NotificationTemplateListResponse,
  QueryNotificationsDto,
  QueryNotificationRecipientsDto,
  QueryNotificationTemplatesDto,
  NotificationRecipientsResponse,
  SendNotificationDto,
  BulkSendNotificationDto,
  CreateNotificationTemplateDto,
  UpdateNotificationTemplateDto,
} from '@/types/notifications';

const BASE_URL = '/notifications';

export interface NotificationChannelSettings {
  notificationInAppEnabled: boolean;
  notificationPushEnabled: boolean;
  notificationEmailEnabled: boolean;
  notificationSmsEnabled: boolean;
}

export type ExternalMessageState =
  | 'pending' | 'sent' | 'failed' | 'not-configured' | 'suppressed';

export interface ExternalMessage {
  id: string;
  kind: string | null;
  recipientName?: string | null;
  channel: string;
  state: ExternalMessageState;
  recipient: string;
  subject: string | null;
  body: string | null;
  attempts: number;
  maxAttempts: number;
  lastError: string | null;
  provider: string | null;
  createdAt: string;
  sentAt: string | null;
}

export interface ReminderSettings {
  absenceEnabled: boolean;
  feeEnabled: boolean;
  resultEnabled: boolean;
  absenceTime: string;
  feeTime: string;
  feeDaysBefore: number;
  feeDaysAfter: number;
  channels: Array<'whatsapp' | 'sms' | 'email'>;
}

export interface ChannelSetupStatus {
  channel: 'whatsapp' | 'sms' | 'email';
  provider: string | null;
  supportedProviders: string[];
  enabled: boolean;
  configured: boolean;
  missingEnvKeys: string[];
}

export interface ParentTemplate {
  kind: string;
  whatsappName: string;
  category: string;
  language: string;
  titleAr: string;
  bodyAr: string;
  variables: { key: string; labelAr: string; exampleAr: string }[];
  previewAr: string;
}

export interface ChannelSetup {
  channels: ChannelSetupStatus[];
  settings: ReminderSettings;
  templates: ParentTemplate[];
}

export const notificationsApi = {
  getChannelSetup: () =>
    httpClient.get<ChannelSetup>(`${BASE_URL}/external/channel-setup`),
  testSend: (data: { channel: string; recipient: string }) =>
    httpClient.post<ExternalMessage>(`${BASE_URL}/external/test-send`, data),
  getChannelSettings: () => httpClient.get<NotificationChannelSettings>(`${BASE_URL}/channel-settings`),
  updateChannelSettings: (data: Partial<NotificationChannelSettings>) =>
    httpClient.patch<NotificationChannelSettings>(`${BASE_URL}/channel-settings`, data),
  getExternalOutbox: () =>
    httpClient.get<ExternalMessage[]>(`${BASE_URL}/external/outbox`),
  retryExternalMessage: (id: string) =>
    httpClient.post(`${BASE_URL}/external/outbox/${id}/retry`),
  getReminderSettings: () =>
    httpClient.get<ReminderSettings>(`${BASE_URL}/external/reminder-settings`),
  updateReminderSettings: (data: Partial<ReminderSettings>) =>
    httpClient.patch<ReminderSettings>(`${BASE_URL}/external/reminder-settings`, data),
  // ─── User Notification APIs (all authenticated roles) ───────────────────────

  /** GET /notifications — current user's notifications (paginated) */
  getMyNotifications: (params?: QueryNotificationsDto) =>
    httpClient.get<NotificationListResponse>(BASE_URL, { params }),

  /** GET /notifications/unread-count */
  getUnreadCount: () =>
    httpClient.get<{ count: number }>(`${BASE_URL}/unread-count`),

  /** GET /notifications/recipients */
  getRecipients: (params?: QueryNotificationRecipientsDto) =>
    httpClient.get<NotificationRecipientsResponse>(`${BASE_URL}/recipients`, { params }),

  /** PUT /notifications/:id/read */
  markAsRead: (id: string) =>
    httpClient.put<NotificationEntity>(`${BASE_URL}/${id}/read`),

  /** PUT /notifications/mark-all-read */
  markAllAsRead: () =>
    httpClient.put<{ message: string; count: number }>(`${BASE_URL}/mark-all-read`),

  /** DELETE /notifications/:id */
  delete: (id: string) =>
    httpClient.delete(`${BASE_URL}/${id}`),

  // ─── Admin APIs ──────────────────────────────────────────────────────────────

  /** POST /notifications/send */
  send: (data: SendNotificationDto) =>
    httpClient.post<NotificationEntity>(`${BASE_URL}/send`, data),

  /** POST /notifications/bulk-send */
  bulkSend: (data: BulkSendNotificationDto) =>
    httpClient.post<{ message: string; count: number }>(`${BASE_URL}/bulk-send`, data),

  /** POST /notifications/schedule */
  schedule: (data: SendNotificationDto & { scheduledFor: string }) =>
    httpClient.post<NotificationEntity>(`${BASE_URL}/schedule`, data),

  /** POST /notifications/test */
  sendTest: () =>
    httpClient.post<NotificationEntity>(`${BASE_URL}/test`),

  // ─── Template APIs ────────────────────────────────────────────────────────────

  /** GET /notifications/templates */
  getTemplates: (params?: QueryNotificationTemplatesDto) =>
    httpClient.get<NotificationTemplateListResponse>(`${BASE_URL}/templates`, { params }),

  /** GET /notifications/templates/:id */
  getTemplateById: (id: string) =>
    httpClient.get<NotificationTemplateEntity>(`${BASE_URL}/templates/${id}`),

  /** POST /notifications/templates */
  createTemplate: (data: CreateNotificationTemplateDto) =>
    httpClient.post<NotificationTemplateEntity>(`${BASE_URL}/templates`, data),

  /** PUT /notifications/templates/:id */
  updateTemplate: (id: string, data: UpdateNotificationTemplateDto) =>
    httpClient.put<NotificationTemplateEntity>(`${BASE_URL}/templates/${id}`, data),

  /** DELETE /notifications/templates/:id */
  deleteTemplate: (id: string) =>
    httpClient.delete(`${BASE_URL}/templates/${id}`),

  /** POST /notifications/templates/:id/send */
  sendFromTemplate: (id: string, body: { userId: string; variables?: Record<string, unknown> }) =>
    httpClient.post<NotificationEntity>(`${BASE_URL}/templates/${id}/send`, body),
};
