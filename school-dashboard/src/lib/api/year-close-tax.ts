/**
 * Client for year close + promotion, country setup templates, tax
 * settings (ZATCA / ETA) and the printable tax invoice.
 *
 * Contract (backend implemented in parallel, built against literally):
 * - GET  /academic-years/:id/close-checks
 *        -> { year, checks: [{key,labelAr,status:'ok'|'warn'|'block',
 *             count,detailAr,fixHref}], canClose }
 * - GET  /academic-years/:id/promotion-preview
 *        -> { lists: {promoted,secondRound,repeat,graduated,incomplete},
 *             counts }   student: {studentId,nameAr,className,
 *             gradeLevelName,percentage,status,reasonAr}
 * - POST /academic-years/:id/close
 *        { targetYear:{name,nameAr,startDate,endDate,terms:[...]}
 *          | targetYearId,
 *          exceptions:[{studentId,decision,reasonAr}],
 *          copy:{curriculum,assignments,timetableDraft,feeStructure},
 *          confirmIncomplete? }
 * - GET  /academic-years/:id/close-record
 * - GET  /school-setup/country-templates
 *        -> [{code:'EG'|'SA'|'GULF',nameAr,currency,termsPerYear,
 *             stages:[{nameAr,grades:[nameAr]}],subjects,dayStructure,
 *             assessment,feeTypes}]
 * - POST /school-setup/apply-template
 *        { templateCode, year:{name,nameAr,startDate,endDate},
 *          stages:[{nameAr,grades:[{nameAr,sections}]}],
 *          subjects?, applyDayStructure, applyAssessment, feeTypes? }
 * - GET/PUT /printing/tax-settings
 *        { country, vatNumber, vatRate, saudiTreatment,
 *          nonSaudiTreatment,
 *          eta:{sellerTaxId,sellerNameAr,activityCode,branchCode,enabled} }
 * - GET  /fees/invoices/:id/tax-invoice
 *        -> { invoiceNumber,issuedAt,seller,buyer,lines,subtotal,
 *             vatTotal,total,currency,zatcaQrBase64,zatcaQrPngDataUrl,
 *             eta:{status,document} }
 *
 * Known contract gaps the UI must survive honestly (flagged to the
 * backend owner, not invented around):
 * - Exception `decision` enum is promote|secondRound|repeat|graduate
 *   and tax treatments are standard|zero|exempt (confirmed against
 *   the parallel backend DTO/calc); `vatRate` is a percent (15).
 *   Unknown server values are still preserved as-is in the UI.
 * - seller/buyer/lines inner fields, close-record, close and
 *   apply-template response shapes are not specified; responses are
 *   normalized defensively and unknown fields are surfaced as
 *   labelled values instead of being dropped or fabricated.
 * - The tax-invoice path is /fees/... while every other fees screen
 *   uses /fees-finance/...; the contract path is used literally.
 *
 * Bodies are sent as JSON strings on purpose: the shared http client
 * strips empty strings / nulls / empty objects from object bodies,
 * but `confirmIncomplete:false`, `exceptions:[]` and clearing a tax
 * field must reach the server literally.
 */
import httpClient from './http-client';

type Rec = Record<string, unknown>;

function asRecord(value: unknown): Rec {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Rec)
    : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function unwrap(payload: unknown): unknown {
  const root = asRecord(payload);
  // Some endpoints wrap in { data: ... }; the contract does not, but
  // unwrapping only when the contract keys are absent is harmless.
  if (
    root.data !== undefined &&
    root.checks === undefined &&
    root.lists === undefined &&
    root.invoiceNumber === undefined &&
    root.country === undefined &&
    root.code === undefined
  ) {
    return root.data;
  }
  return payload;
}

function str(value: unknown): string {
  return typeof value === 'string' ? value : value == null ? '' : String(value);
}

function num(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function bool(value: unknown): boolean {
  return value === true;
}

const jsonHeaders = { headers: { 'Content-Type': 'application/json' } };
const jsonBody = (payload: unknown): string => JSON.stringify(payload ?? {});

export function yearCloseTaxErrorStatus(error: unknown): number | undefined {
  return (error as { response?: { status?: number } })?.response?.status;
}

/** The backend's own (Arabic) reason, ready to show as-is. */
export function yearCloseTaxServerMessage(error: unknown): string | null {
  const data = (error as { response?: { data?: { message?: unknown } } })
    ?.response?.data;
  const message = data?.message;
  if (typeof message === 'string' && message.trim()) return message;
  if (Array.isArray(message) && typeof message[0] === 'string') return message[0];
  return null;
}

/**
 * Flatten an unspecified response object into labelled scalar rows so
 * a close record / apply result can be shown truthfully even though
 * its exact shape is not in the contract. Nested objects/arrays are
 * counted, never invented.
 */
export interface LabelledValue {
  key: string;
  value: string;
  count?: number;
}

export function labelledValues(payload: unknown, depth = 0): LabelledValue[] {
  const root = asRecord(unwrap(payload));
  const rows: LabelledValue[] = [];
  for (const [key, value] of Object.entries(root)) {
    if (value == null || value === '') continue;
    if (Array.isArray(value)) {
      rows.push({ key, value: '', count: value.length });
    } else if (typeof value === 'object') {
      if (depth === 0) {
        for (const inner of labelledValues(value, depth + 1)) {
          rows.push({ ...inner, key: `${key}.${inner.key}` });
        }
      }
    } else {
      rows.push({ key, value: str(value) });
    }
  }
  return rows;
}

/** Numeric counts a response reports about itself, e.g. {created:{classes:12}}. */
export function extractCounts(payload: unknown): LabelledValue[] {
  return labelledValues(payload).filter(
    (row) => row.count !== undefined || num(row.value) !== null,
  );
}

// =====================================================================
// Year close + promotion
// =====================================================================

export type CloseCheckStatus = 'ok' | 'warn' | 'block';

export interface CloseCheck {
  key: string;
  labelAr: string;
  status: CloseCheckStatus;
  count: number | null;
  detailAr: string;
  fixHref: string;
}

export interface CloseChecks {
  year: {
    id: string;
    name: string;
    nameAr: string;
    status: string;
    startDate: string;
    endDate: string;
  } | null;
  checks: CloseCheck[];
  canClose: boolean;
}

export const PROMOTION_LIST_KEYS = [
  'promoted',
  'secondRound',
  'repeat',
  'graduated',
  'incomplete',
] as const;
export type PromotionListKey = (typeof PROMOTION_LIST_KEYS)[number];

export interface PromotionStudent {
  studentId: string;
  nameAr: string;
  className: string;
  gradeLevelName: string;
  percentage: number | null;
  status: string;
  reasonAr: string;
}

export interface PromotionPreview {
  lists: Record<PromotionListKey, PromotionStudent[]>;
  counts: Record<PromotionListKey, number>;
  total: number;
}

export interface CloseException {
  studentId: string;
  decision: string;
  reasonAr: string;
}

export interface CloseCopyOptions {
  curriculum: boolean;
  assignments: boolean;
  timetableDraft: boolean;
  feeStructure: boolean;
}

export interface CloseYearPayload {
  targetYear?: {
    name: string;
    nameAr: string;
    startDate: string;
    endDate: string;
    terms: Array<{
      name: string;
      nameAr: string;
      startDate: string;
      endDate: string;
    }>;
  };
  targetYearId?: string;
  exceptions: CloseException[];
  copy: CloseCopyOptions;
  confirmIncomplete?: boolean;
}

function normalizeCloseChecks(payload: unknown): CloseChecks {
  const root = asRecord(unwrap(payload));
  const yearRaw = asRecord(root.year);
  const checks = asArray(root.checks).map((item) => {
    const check = asRecord(item);
    const status = str(check.status);
    return {
      key: str(check.key),
      labelAr: str(check.labelAr) || str(check.label) || str(check.key),
      status: (status === 'ok' || status === 'warn' || status === 'block'
        ? status
        : 'warn') as CloseCheckStatus,
      count: num(check.count),
      detailAr: str(check.detailAr) || str(check.detail),
      fixHref: str(check.fixHref),
    };
  });
  return {
    year: yearRaw.id
      ? {
          id: str(yearRaw.id),
          name: str(yearRaw.name),
          nameAr: str(yearRaw.nameAr),
          status: str(yearRaw.status),
          startDate: str(yearRaw.startDate),
          endDate: str(yearRaw.endDate),
        }
      : null,
    checks,
    canClose: bool(root.canClose),
  };
}

function normalizePromotionStudent(item: unknown): PromotionStudent {
  const student = asRecord(item);
  return {
    studentId: str(student.studentId) || str(student.id),
    nameAr: str(student.nameAr) || str(student.name),
    className: str(student.className),
    gradeLevelName: str(student.gradeLevelName),
    percentage: num(student.percentage),
    status: str(student.status),
    reasonAr: str(student.reasonAr) || str(student.reason),
  };
}

function normalizePromotionPreview(payload: unknown): PromotionPreview {
  const root = asRecord(unwrap(payload));
  const listsRaw = asRecord(root.lists);
  const countsRaw = asRecord(root.counts);
  const lists = {} as Record<PromotionListKey, PromotionStudent[]>;
  const counts = {} as Record<PromotionListKey, number>;
  let total = 0;
  for (const key of PROMOTION_LIST_KEYS) {
    lists[key] = asArray(listsRaw[key]).map(normalizePromotionStudent);
    // Trust the server count when present; otherwise the list length
    // is the only honest number available.
    counts[key] = num(countsRaw[key]) ?? lists[key].length;
    total += counts[key];
  }
  return { lists, counts, total };
}

// =====================================================================
// Country templates
// =====================================================================

export type CountryTemplateCode = 'EG' | 'SA' | 'GULF';

export interface CountryTemplateStage {
  nameAr: string;
  grades: string[];
}

export interface CountryTemplate {
  code: string;
  nameAr: string;
  currency: string;
  termsPerYear: number | null;
  stages: CountryTemplateStage[];
  /** Subject names as the template lists them (strings or {nameAr}). */
  subjects: string[];
  /** Kept raw: shown as a summary, applied server-side by flag. */
  dayStructure: unknown;
  assessment: unknown;
  feeTypes: string[];
}

/** Template list entries may be plain names or {nameAr|name} objects. */
function nameList(value: unknown): string[] {
  return asArray(value)
    .map((item) => {
      if (typeof item === 'string') return item;
      const record = asRecord(item);
      return str(record.nameAr) || str(record.name);
    })
    .filter(Boolean);
}

function normalizeCountryTemplate(item: unknown): CountryTemplate {
  const template = asRecord(item);
  return {
    code: str(template.code),
    nameAr: str(template.nameAr) || str(template.name) || str(template.code),
    currency: str(template.currency),
    termsPerYear: num(template.termsPerYear),
    stages: asArray(template.stages).map((stageItem) => {
      const stage = asRecord(stageItem);
      return {
        nameAr: str(stage.nameAr) || str(stage.name),
        grades: nameList(stage.grades),
      };
    }),
    subjects: nameList(template.subjects),
    dayStructure: template.dayStructure ?? null,
    assessment: template.assessment ?? null,
    feeTypes: nameList(template.feeTypes),
  };
}

export interface ApplyTemplatePayload {
  templateCode: string;
  year: { name: string; nameAr: string; startDate: string; endDate: string };
  stages: Array<{
    nameAr: string;
    grades: Array<{ nameAr: string; sections: number }>;
  }>;
  subjects?: string[];
  applyDayStructure: boolean;
  applyAssessment: boolean;
  feeTypes?: string[];
}

// =====================================================================
// Tax settings + tax invoice
// =====================================================================

export interface TaxSettings {
  country: string;
  vatNumber: string;
  vatRate: number | null;
  saudiTreatment: string;
  nonSaudiTreatment: string;
  eta: {
    sellerTaxId: string;
    sellerNameAr: string;
    activityCode: string;
    branchCode: string;
    enabled: boolean;
  };
}

export const EMPTY_TAX_SETTINGS: TaxSettings = {
  country: '',
  vatNumber: '',
  vatRate: null,
  saudiTreatment: '',
  nonSaudiTreatment: '',
  eta: {
    sellerTaxId: '',
    sellerNameAr: '',
    activityCode: '',
    branchCode: '',
    enabled: false,
  },
};

function normalizeTaxSettings(payload: unknown): TaxSettings {
  const root = asRecord(unwrap(payload));
  const eta = asRecord(root.eta);
  return {
    country: str(root.country),
    vatNumber: str(root.vatNumber),
    vatRate: num(root.vatRate),
    saudiTreatment: str(root.saudiTreatment),
    nonSaudiTreatment: str(root.nonSaudiTreatment),
    eta: {
      sellerTaxId: str(eta.sellerTaxId),
      sellerNameAr: str(eta.sellerNameAr),
      activityCode: str(eta.activityCode),
      branchCode: str(eta.branchCode),
      enabled: bool(eta.enabled),
    },
  };
}

export interface TaxInvoiceLine {
  description: string;
  quantity: number | null;
  unitPrice: number | null;
  amount: number | null;
  vatAmount: number | null;
  total: number | null;
}

export interface TaxInvoice {
  invoiceNumber: string;
  issuedAt: string;
  seller: LabelledValue[];
  buyer: LabelledValue[];
  lines: TaxInvoiceLine[];
  subtotal: number | null;
  vatTotal: number | null;
  total: number | null;
  currency: string;
  zatcaQrBase64: string;
  /** Scannable PNG data URL of the same TLV payload; '' when absent. */
  zatcaQrPngDataUrl: string;
  eta: { status: string; document: unknown };
}

function partyRows(value: unknown): LabelledValue[] {
  if (typeof value === 'string') return value ? [{ key: 'name', value }] : [];
  return labelledValues(value);
}

function normalizeTaxInvoice(payload: unknown): TaxInvoice {
  const root = asRecord(unwrap(payload));
  const eta = asRecord(root.eta);
  return {
    invoiceNumber: str(root.invoiceNumber),
    issuedAt: str(root.issuedAt),
    seller: partyRows(root.seller),
    buyer: partyRows(root.buyer),
    lines: asArray(root.lines).map((item) => {
      const line = asRecord(item);
      return {
        description:
          str(line.descriptionAr) ||
          str(line.description) ||
          str(line.nameAr) ||
          str(line.name) ||
          str(line.title),
        quantity: num(line.quantity) ?? num(line.qty),
        unitPrice: num(line.unitPrice) ?? num(line.price),
        amount: num(line.amount) ?? num(line.subtotal) ?? num(line.netAmount),
        vatAmount: num(line.vatAmount) ?? num(line.taxAmount) ?? num(line.vat),
        total: num(line.total) ?? num(line.totalAmount) ?? num(line.grossAmount),
      };
    }),
    subtotal: num(root.subtotal),
    vatTotal: num(root.vatTotal) ?? num(root.vatAmount) ?? num(root.taxTotal),
    total: num(root.total) ?? num(root.totalAmount),
    currency: str(root.currency),
    zatcaQrBase64: str(root.zatcaQrBase64),
    zatcaQrPngDataUrl: str(root.zatcaQrPngDataUrl),
    eta: { status: str(eta.status), document: eta.document ?? null },
  };
}

// =====================================================================
// API
// =====================================================================

export const yearCloseTaxApi = {
  async getCloseChecks(yearId: string): Promise<CloseChecks> {
    const res = await httpClient.get(
      `/academic-years/${encodeURIComponent(yearId)}/close-checks`,
    );
    return normalizeCloseChecks(res.data);
  },

  async getPromotionPreview(yearId: string): Promise<PromotionPreview> {
    const res = await httpClient.get(
      `/academic-years/${encodeURIComponent(yearId)}/promotion-preview`,
    );
    return normalizePromotionPreview(res.data);
  },

  /** Response shape is not in the contract; returned raw for display. */
  async closeYear(yearId: string, payload: CloseYearPayload): Promise<unknown> {
    const res = await httpClient.post(
      `/academic-years/${encodeURIComponent(yearId)}/close`,
      jsonBody(payload),
      jsonHeaders,
    );
    return unwrap(res.data);
  },

  /** 404 (no close yet) is a normal state; the caller decides. */
  async getCloseRecord(yearId: string): Promise<unknown> {
    const res = await httpClient.get(
      `/academic-years/${encodeURIComponent(yearId)}/close-record`,
    );
    return unwrap(res.data);
  },

  async getCountryTemplates(): Promise<CountryTemplate[]> {
    const res = await httpClient.get('/school-setup/country-templates');
    const data = unwrap(res.data);
    const list = Array.isArray(data) ? data : asArray(asRecord(data).templates);
    return list.map(normalizeCountryTemplate).filter((t) => t.code);
  },

  /** Response shape is not in the contract; returned raw for display. */
  async applyTemplate(payload: ApplyTemplatePayload): Promise<unknown> {
    const res = await httpClient.post(
      '/school-setup/apply-template',
      jsonBody(payload),
      jsonHeaders,
    );
    return unwrap(res.data);
  },

  async getTaxSettings(): Promise<TaxSettings> {
    const res = await httpClient.get('/printing/tax-settings');
    return normalizeTaxSettings(res.data);
  },

  async updateTaxSettings(settings: TaxSettings): Promise<TaxSettings> {
    const res = await httpClient.put(
      '/printing/tax-settings',
      jsonBody(settings),
      jsonHeaders,
    );
    // If the server echoes nothing useful, the saved draft is the truth.
    const saved = normalizeTaxSettings(res.data);
    return saved.country || saved.vatNumber || saved.eta.sellerTaxId
      ? saved
      : settings;
  },

  async getTaxInvoice(invoiceId: string): Promise<TaxInvoice> {
    const res = await httpClient.get(
      `/fees/invoices/${encodeURIComponent(invoiceId)}/tax-invoice`,
    );
    return normalizeTaxInvoice(res.data);
  },
};
