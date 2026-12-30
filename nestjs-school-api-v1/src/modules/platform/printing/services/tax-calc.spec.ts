import {
  decodeZatcaQrBase64,
  detectSaudiNationality,
  isValidSaudiVatNumber,
  splitVatInclusive,
  zatcaQrBase64,
  zatcaQrPngDataUrl,
} from './tax-calc';

describe('tax-calc (ZATCA TLV + VAT split)', () => {
  it('encodes the five ZATCA Phase-1 TLV fields and decodes them back', () => {
    const qr = zatcaQrBase64({
      sellerName: 'مدارس النور الأهلية',
      vatNumber: '300000000000003',
      timestampIso: '2026-12-30T10:15:00.000Z',
      total: 1150,
      vatTotal: 150,
    });
    const fields = decodeZatcaQrBase64(qr);
    expect(fields[1]).toBe('مدارس النور الأهلية');
    expect(fields[2]).toBe('300000000000003');
    expect(fields[3]).toBe('2026-12-30T10:15:00.000Z');
    expect(fields[4]).toBe('1150.00');
    expect(fields[5]).toBe('150.00');
  });

  it('uses UTF-8 byte length, not character count, for Arabic seller names', () => {
    const qr = zatcaQrBase64({
      sellerName: 'مدرسة',
      vatNumber: '300000000000003',
      timestampIso: '2026-12-30T10:15:00.000Z',
      total: 100,
      vatTotal: 0,
    });
    const raw = Buffer.from(qr, 'base64');
    // 'مدرسة' is 5 Arabic chars = 10 UTF-8 bytes.
    expect(raw[0]).toBe(1);
    expect(raw[1]).toBe(10);
    expect(decodeZatcaQrBase64(qr)[1]).toBe('مدرسة');
  });

  it('fails closed in Arabic when a TLV value exceeds 255 bytes', () => {
    expect(() =>
      zatcaQrBase64({
        sellerName: 'م'.repeat(200),
        vatNumber: '300000000000003',
        timestampIso: '2026-12-30T10:15:00.000Z',
        total: 100,
        vatTotal: 0,
      }),
    ).toThrow(/أطول من الحد المسموح/);
  });

  it('splits a VAT-inclusive total so subtotal + VAT reconciles exactly', () => {
    expect(splitVatInclusive(1150, 'standard', 15)).toEqual({
      vatRate: 15,
      subtotal: 1000,
      vatAmount: 150,
      total: 1150,
    });
    const odd = splitVatInclusive(999.99, 'standard', 15);
    expect(Math.round((odd.subtotal + odd.vatAmount) * 100) / 100).toBe(999.99);
  });

  it('exempt and zero treatments charge no VAT but stay distinct', () => {
    expect(splitVatInclusive(1150, 'exempt', 15)).toEqual({
      vatRate: 0,
      subtotal: 1150,
      vatAmount: 0,
      total: 1150,
    });
    expect(splitVatInclusive(1150, 'zero', 15).vatAmount).toBe(0);
    expect(splitVatInclusive(1150, 'standard', 0).vatAmount).toBe(0);
  });

  it('detects Saudi nationality from recorded text; unknown stays null', () => {
    expect(detectSaudiNationality('سعودي')).toBe(true);
    expect(detectSaudiNationality('السعودية')).toBe(true);
    expect(detectSaudiNationality('Saudi')).toBe(true);
    expect(detectSaudiNationality('SA')).toBe(true);
    expect(detectSaudiNationality('مصري')).toBe(false);
    expect(detectSaudiNationality('')).toBeNull();
    expect(detectSaudiNationality(null)).toBeNull();
    expect(detectSaudiNationality(undefined)).toBeNull();
  });

  it('renders the TLV payload as a scannable PNG data URL', async () => {
    const qr = zatcaQrBase64({
      sellerName: 'مدارس النور الأهلية',
      vatNumber: '300000000000003',
      timestampIso: '2026-12-30T10:15:00.000Z',
      total: 1150,
      vatTotal: 150,
    });
    const png = await zatcaQrPngDataUrl(qr);
    expect(png).toMatch(/^data:image\/png;base64,iVBOR/);
  });

  it('PNG rendering failure returns null instead of breaking the invoice', async () => {
    await expect(zatcaQrPngDataUrl(null)).resolves.toBeNull();
    await expect(zatcaQrPngDataUrl('')).resolves.toBeNull();
    // Far beyond QR capacity: must degrade to null, never throw.
    await expect(zatcaQrPngDataUrl('A'.repeat(10000))).resolves.toBeNull();
  });

  it('validates Saudi VAT numbers as 15 digits', () => {
    expect(isValidSaudiVatNumber('300000000000003')).toBe(true);
    expect(isValidSaudiVatNumber('30000000000003')).toBe(false);
    expect(isValidSaudiVatNumber('30000000000000A')).toBe(false);
    expect(isValidSaudiVatNumber('')).toBe(false);
    expect(isValidSaudiVatNumber(null)).toBe(false);
  });
});
