import { MessageChannel, MessageResult, MessageStatus } from '../message-sender.types';

/** Env values arrive as strings; "false" must never be truthy. */
export function parseEnvBoolean(value: unknown, fallback = false): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (['true', '1', 'yes', 'on'].includes(normalized)) return true;
    if (['false', '0', 'no', 'off', ''].includes(normalized)) return false;
  }
  return fallback;
}

export function notConfigured(channel: MessageChannel, reason: string): MessageResult {
  return {
    status: MessageStatus.NOT_CONFIGURED,
    channel,
    error: reason,
    timestamp: new Date(),
    providerData: { configured: false },
  };
}

export function providerFailed(
  channel: MessageChannel,
  provider: string,
  error: string,
): MessageResult {
  return {
    status: MessageStatus.FAILED,
    channel,
    error,
    timestamp: new Date(),
    providerData: { provider, configured: true },
  };
}

export function providerSucceeded(
  channel: MessageChannel,
  provider: string,
  messageId?: string,
): MessageResult {
  return {
    status: MessageStatus.SUCCESS,
    channel,
    messageId,
    timestamp: new Date(),
    providerData: { provider, configured: true },
  };
}

export interface ProviderHttpResponse {
  ok: boolean;
  status: number;
  bodyText: string;
  json: any;
  headers: Headers;
}

/**
 * Single HTTP egress point for messaging providers. Tests stub global fetch;
 * production calls only happen when a provider is explicitly enabled and
 * fully configured. Never logs credentials or message bodies.
 */
export async function providerFetch(
  url: string,
  init: RequestInit,
  timeoutMs = 10_000,
): Promise<ProviderHttpResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    const bodyText = await response.text().catch(() => '');
    let json: any = null;
    try {
      json = bodyText ? JSON.parse(bodyText) : null;
    } catch {
      json = null;
    }
    return { ok: response.ok, status: response.status, bodyText, json, headers: response.headers };
  } finally {
    clearTimeout(timer);
  }
}

export function httpErrorSummary(provider: string, response: ProviderHttpResponse): string {
  const detail =
    response.json?.message ||
    response.json?.error?.message ||
    response.json?.error ||
    response.json?.errors?.[0]?.message ||
    '';
  const suffix = typeof detail === 'string' && detail ? `: ${detail.slice(0, 200)}` : '';
  return `${provider} request failed with HTTP ${response.status}${suffix}`;
}
