/**
 * Client for the unified printing module (school print identity,
 * sensitive-document print log, server-PDF capability) and the
 * configurable government-style outputs.
 *
 * Contract (backend implemented in parallel):
 * - GET    /printing/identity        -> { school, settings }
 * - PATCH  /printing/identity        -> updated identity
 * - POST   /printing/log             { documentType, referenceId?, title?, copies? }
 * - GET    /printing/pdf-capability  -> { serverPdf, reasonAr }
 * - GET    /printing/gov/templates
 * - PATCH  /printing/gov/columns     { template, columns: [{key,label,enabled}] }
 * - POST   /printing/gov/preview     { template, academicYearId?, termId?, classId?, gradeLevelId? }
 *                                    -> { columns, rows, total, missing, missingCount }
 * - POST   /printing/gov/export      (same + confirmMissing) -> CSV file,
 *                                    or 422 with the missing-data list.
 *
 * Bodies are sent as JSON strings on purpose: the shared http client
 * strips empty strings / nulls from object bodies, but clearing a
 * footer note or disabling a column must reach the server literally.
 * Responses are normalized defensively (array vs wrapped object,
 * string vs object columns) so a small shape difference degrades to
 * an honest empty state instead of a crash or invented data.
 */
import httpClient from './http-client';

export interface PrintSignature {
  role: string;
  name: string;
}

export interface PrintSchoolIdentity {
  name: string;
  nameAr: string;
  logo: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  countryCode: string;
  currency: string;
}

export interface PrintIdentitySettings {
  licenseNumber: string;
  footerNote: string;
  showPrintedBy: boolean;
  signatures: PrintSignature[];
}

export interface PrintIdentity {
  school: PrintSchoolIdentity;
  settings: PrintIdentitySettings;
}

export interface PdfCapability {
  serverPdf: boolean;
  reasonAr: string;
}

export interface GovColumn {
  key: string;
  label: string;
  enabled: boolean;
}

export interface GovTemplate {
  key: string;
  name: string;
  nameAr: string;
  description: string;
  descriptionAr: string;
  columns: GovColumn[];
}

export interface GovMissingItem {
  studentId?: string;
  studentName: string;
  field: string;
  fixHintAr: string;
}

export interface GovPreview {
  columns: GovColumn[];
  rows: Array<Record<string, unknown>>;
  total: number;
  missing: GovMissingItem[];
  missingCount: number;
}

export interface GovContext {
  template: string;
  academicYearId?: string;
  termId?: string;
  classId?: string;
  gradeLevelId?: string;
}

/** 422 from gov export: export is blocked until missing data is fixed or confirmed. */
export class GovExportBlockedError extends Error {
  missing: GovMissingItem[];
  missingCount: number;

  constructor(missing: GovMissingItem[], missingCount: number) {
    super('gov-export-blocked');
    this.name = 'GovExportBlockedError';
    this.missing = missing;
    this.missingCount = missingCount;
  }
}

type Rec = Record<string, unknown>;

function asRecord(value: unknown): Rec {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Rec)
    : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function str(value: unknown): string {
  return typeof value === 'string' ? value : value == null ? '' : String(value);
}

/** Backend payloads may arrive bare or wrapped in { data: ... }. */
function unwrap(payload: unknown): unknown {
  const rec = asRecord(payload);
  return 'data' in rec && rec.data !== undefined ? rec.data : payload;
}

function jsonBody(payload: unknown): string {
  return JSON.stringify(payload ?? {});
}

const jsonHeaders = { headers: { 'Content-Type': 'application/json' } };

export function normalizeIdentity(payload: unknown): PrintIdentity {
  const root = asRecord(unwrap(payload));
  const school = asRecord(root.school);
  const settings = asRecord(root.settings);
  return {
    school: {
      name: str(school.name),
      nameAr: str(school.nameAr),
      logo: str(school.logo ?? school.logoUrl),
      address: str(school.address),
      phone: str(school.phone),
      email: str(school.email),
      website: str(school.website),
      countryCode: str(school.countryCode),
      currency: str(school.currency),
    },
    settings: {
      licenseNumber: str(settings.licenseNumber),
      footerNote: str(settings.footerNote),
      showPrintedBy: settings.showPrintedBy !== false,
      signatures: asArray(settings.signatures)
        .map((item) => {
          const sig = asRecord(item);
          return { role: str(sig.role), name: str(sig.name) };
        })
        .filter((sig) => sig.role || sig.name),
    },
  };
}

export function normalizeGovColumns(value: unknown): GovColumn[] {
  return asArray(value)
    .map((item) => {
      if (typeof item === 'string') return { key: item, label: item, enabled: true };
      const col = asRecord(item);
      const key = str(col.key ?? col.id ?? col.field);
      return {
        key,
        label: str(col.label ?? col.labelAr ?? col.name ?? col.nameAr) || key,
        enabled: col.enabled !== false,
      };
    })
    .filter((col) => col.key);
}

function normalizeMissing(value: unknown): GovMissingItem[] {
  return asArray(value).map((item) => {
    const rec = asRecord(item);
    return {
      studentId: str(rec.studentId) || undefined,
      studentName: str(rec.studentName ?? rec.studentNameAr ?? rec.name),
      field: str(rec.field ?? rec.fieldLabel ?? rec.column),
      fixHintAr: str(rec.fixHintAr ?? rec.fixHint ?? rec.hint),
    };
  });
}

export const printingApi = {
  async getIdentity(): Promise<PrintIdentity> {
    const res = await httpClient.get('/printing/identity');
    return normalizeIdentity(res.data);
  },

  async updateIdentity(identity: PrintIdentity): Promise<PrintIdentity> {
    const res = await httpClient.patch(
      '/printing/identity',
      jsonBody(identity),
      jsonHeaders,
    );
    return normalizeIdentity(res.data);
  },

  /**
   * Audit log for sensitive documents (certificates, receipts...).
   * Fire-and-forget by design: a logging failure must never block or
   * delay printing, so callers do not await this.
   */
  logPrint(payload: {
    documentType: string;
    referenceId?: string;
    title?: string;
    copies?: number;
  }): void {
    void httpClient
      .post('/printing/log', jsonBody(payload), jsonHeaders)
      .catch(() => undefined);
  },

  async getPdfCapability(): Promise<PdfCapability> {
    const res = await httpClient.get('/printing/pdf-capability');
    const rec = asRecord(unwrap(res.data));
    return {
      serverPdf: rec.serverPdf === true,
      reasonAr: str(rec.reasonAr ?? rec.reason),
    };
  },

  async listGovTemplates(): Promise<GovTemplate[]> {
    const res = await httpClient.get('/printing/gov/templates');
    const payload = unwrap(res.data);
    const list = Array.isArray(payload)
      ? payload
      : asArray(asRecord(payload).templates ?? asRecord(payload).items);
    return list
      .map((item) => {
        const rec = asRecord(item);
        const key = str(rec.key ?? rec.id ?? rec.template);
        return {
          key,
          name: str(rec.name),
          nameAr: str(rec.nameAr),
          description: str(rec.description),
          descriptionAr: str(rec.descriptionAr),
          columns: normalizeGovColumns(rec.columns),
        };
      })
      .filter((template) => template.key);
  },

  async updateGovColumns(
    template: string,
    columns: GovColumn[],
  ): Promise<GovColumn[]> {
    const res = await httpClient.patch(
      '/printing/gov/columns',
      jsonBody({ template, columns }),
      jsonHeaders,
    );
    const payload = asRecord(unwrap(res.data));
    const saved = normalizeGovColumns(payload.columns);
    return saved.length > 0 ? saved : columns;
  },

  async previewGov(context: GovContext): Promise<GovPreview> {
    const res = await httpClient.post(
      '/printing/gov/preview',
      jsonBody(context),
      jsonHeaders,
    );
    const rec = asRecord(unwrap(res.data));
    const rows = asArray(rec.rows).map((row) => asRecord(row));
    const missing = normalizeMissing(rec.missing);
    return {
      columns: normalizeGovColumns(rec.columns),
      rows,
      total:
        typeof rec.total === 'number' && Number.isFinite(rec.total)
          ? rec.total
          : rows.length,
      missing,
      missingCount:
        typeof rec.missingCount === 'number' && Number.isFinite(rec.missingCount)
          ? rec.missingCount
          : missing.length,
    };
  },

  /**
   * Export the government-style file. Resolves with the CSV blob;
   * rejects with GovExportBlockedError on a 422 missing-data block
   * so the screen can list exactly what is missing before the admin
   * explicitly confirms exporting anyway.
   */
  async exportGov(
    context: GovContext & { confirmMissing?: boolean },
  ): Promise<{ blob: Blob; filename: string }> {
    try {
      const res = await httpClient.post('/printing/gov/export', jsonBody(context), {
        ...jsonHeaders,
        responseType: 'blob',
      });
      const disposition = str(
        (res.headers as Rec | undefined)?.['content-disposition'],
      );
      const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
      const filename = match
        ? decodeURIComponent(match[1])
        : `${context.template}-${new Date().toISOString().slice(0, 10)}.csv`;
      return { blob: res.data as Blob, filename };
    } catch (error) {
      const response = (error as { response?: { status?: number; data?: unknown } })
        ?.response;
      if (response?.status === 422) {
        let payload: unknown = response.data;
        if (payload instanceof Blob) {
          try {
            payload = JSON.parse(await payload.text());
          } catch {
            payload = {};
          }
        }
        const rec = asRecord(unwrap(payload));
        const missing = normalizeMissing(rec.missing);
        const missingCount =
          typeof rec.missingCount === 'number' ? rec.missingCount : missing.length;
        throw new GovExportBlockedError(missing, missingCount);
      }
      throw error;
    }
  },
};

/** HTTP status of an api error, when the server answered at all. */
export function printingErrorStatus(error: unknown): number | undefined {
  return (error as { response?: { status?: number } })?.response?.status;
}

/** The backend's own (Arabic) reason, ready to show as-is. */
export function printingServerMessage(error: unknown): string | null {
  const data = (error as { response?: { data?: { message?: unknown } } })?.response
    ?.data;
  const message = data?.message;
  if (typeof message === 'string' && message.trim()) return message;
  if (Array.isArray(message) && typeof message[0] === 'string') return message[0];
  return null;
}
