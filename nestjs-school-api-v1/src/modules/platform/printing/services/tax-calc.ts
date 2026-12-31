/**
 * Pure tax arithmetic (حساب الضريبة) — no database, no Nest.
 *
 * ZATCA simplified-invoice QR (Phase 1 / مرحلة الإصدار): five TLV
 * fields encoded as [tag:1 byte][length:1 byte][value:UTF-8 bytes],
 * the whole byte string Base64-encoded:
 *   1 seller name, 2 VAT registration number, 3 timestamp (ISO 8601),
 *   4 invoice total incl. VAT, 5 VAT total.
 * Amounts are rendered with exactly two decimals. A value longer than
 * 255 UTF-8 bytes cannot be encoded in one length byte — that fails
 * closed with an Arabic error instead of emitting a broken QR.
 *
 * Fee invoice totals in this platform are the amount the parent owes,
 * i.e. VAT-inclusive when VAT applies. The tax invoice therefore
 * splits the total: subtotal = total / (1 + rate), vat = total -
 * subtotal, so subtotal + vat always reconciles to the invoice total.
 * Exempt (معفى) and zero-rated (صفرية) treatments both charge 0 VAT
 * but stay distinct labels, because they are different tax treatments.
 */

import * as QRCode from 'qrcode';

export type TaxCountry = 'SA' | 'EG' | 'OTHER';
export type TaxTreatment = 'exempt' | 'zero' | 'standard';

export const TAX_COUNTRIES: readonly TaxCountry[] = ['SA', 'EG', 'OTHER'];
export const TAX_TREATMENTS: readonly TaxTreatment[] = ['exempt', 'zero', 'standard'];

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export interface ZatcaQrInput {
  sellerName: string;
  vatNumber: string;
  /** ISO 8601 timestamp of issuance. */
  timestampIso: string;
  /** Invoice total including VAT. */
  total: number;
  /** VAT total. */
  vatTotal: number;
}

function tlvField(tag: number, value: string): Buffer {
  const bytes = Buffer.from(value, 'utf8');
  if (bytes.length > 255) {
    throw new Error(
      'قيمة في رمز QR الضريبي أطول من الحد المسموح — قصّر اسم البائع في إعدادات الضريبة ثم أعد المحاولة',
    );
  }
  return Buffer.concat([Buffer.from([tag, bytes.length]), bytes]);
}

/** ZATCA Phase-1 TLV payload, Base64. Throws Arabic Error on overflow. */
export function zatcaQrBase64(input: ZatcaQrInput): string {
  const payload = Buffer.concat([
    tlvField(1, input.sellerName),
    tlvField(2, input.vatNumber),
    tlvField(3, input.timestampIso),
    tlvField(4, input.total.toFixed(2)),
    tlvField(5, input.vatTotal.toFixed(2)),
  ]);
  return payload.toString('base64');
}

/**
 * Scannable QR image for the invoice: a PNG data URL encoding the
 * exact same TLV Base64 string returned as `zatcaQrBase64` (that is
 * what ZATCA scanners decode). Rendering failure must never break the
 * invoice — it returns null and the caller still returns the TLV text.
 */
export async function zatcaQrPngDataUrl(
  tlvBase64: string | null | undefined,
): Promise<string | null> {
  if (!tlvBase64) return null;
  try {
    return await QRCode.toDataURL(tlvBase64, {
      type: 'image/png',
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 320,
    });
  } catch {
    return null;
  }
}

/** Decode a ZATCA TLV Base64 payload back to tag -> value (verification/tests). */
export function decodeZatcaQrBase64(base64: string): Record<number, string> {
  const buffer = Buffer.from(base64, 'base64');
  const fields: Record<number, string> = {};
  let offset = 0;
  while (offset < buffer.length) {
    const tag = buffer[offset];
    const length = buffer[offset + 1];
    if (tag === undefined || length === undefined || offset + 2 + length > buffer.length) {
      throw new Error('رمز QR الضريبي غير صالح');
    }
    fields[tag] = buffer.subarray(offset + 2, offset + 2 + length).toString('utf8');
    offset += 2 + length;
  }
  return fields;
}

export interface VatSplit {
  /** Effective VAT rate percent applied (0 for exempt/zero). */
  vatRate: number;
  subtotal: number;
  vatAmount: number;
  total: number;
}

/**
 * Split a VAT-inclusive total by treatment. `configuredRate` is the
 * school-configured standard rate percent (e.g. 15); exempt and zero
 * always produce 0 VAT with the full amount as subtotal.
 */
export function splitVatInclusive(
  total: number,
  treatment: TaxTreatment,
  configuredRate: number,
): VatSplit {
  const cleanTotal = round2(total);
  if (treatment !== 'standard' || !(configuredRate > 0)) {
    return { vatRate: 0, subtotal: cleanTotal, vatAmount: 0, total: cleanTotal };
  }
  const subtotal = round2(cleanTotal / (1 + configuredRate / 100));
  return {
    vatRate: configuredRate,
    subtotal,
    vatAmount: round2(cleanTotal - subtotal),
    total: cleanTotal,
  };
}

/**
 * Saudi-national detection from a free-text nationality as recorded on
 * the student (e.g. «سعودي», «السعودية», "Saudi", "SA"). Returns null
 * when nationality is not recorded — the caller must then apply an
 * explicit, flagged default rather than guessing silently.
 */
export function detectSaudiNationality(nationality: string | null | undefined): boolean | null {
  const value = (nationality ?? '').trim();
  if (!value) return null;
  const normalized = value.toLowerCase().replace(/[\s_-]+/g, ' ');
  // Negations first: «غير سعودي» / "non-Saudi" contains «سعود»/saudi but
  // is explicitly NOT Saudi — reading it as Saudi taxed the wrong side.
  if (
    /غير\s*(ال)?سعود/.test(value) ||
    normalized.includes('non saudi') ||
    normalized.includes('not saudi') ||
    normalized.includes('nonsaudi') ||
    value.includes('أجنبي') ||
    value.includes('اجنبي') ||
    normalized.includes('expat') ||
    normalized.includes('foreign')
  ) {
    return false;
  }
  if (
    value.includes('سعود') ||
    normalized === 'sa' ||
    normalized === 'ksa' ||
    normalized.includes('saudi')
  ) {
    return true;
  }
  return false;
}

/** Saudi VAT registration numbers are 15 digits. */
export function isValidSaudiVatNumber(vatNumber: string | null | undefined): boolean {
  return /^\d{15}$/.test((vatNumber ?? '').trim());
}

export function treatmentLabelAr(treatment: TaxTreatment): string {
  switch (treatment) {
    case 'exempt':
      return 'معفى من ضريبة القيمة المضافة';
    case 'zero':
      return 'خاضع بنسبة صفرية';
    case 'standard':
      return 'خاضع للنسبة الأساسية';
  }
}
