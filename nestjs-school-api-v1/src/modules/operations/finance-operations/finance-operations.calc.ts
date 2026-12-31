import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * Pure calculation helpers for expenses / payroll / purchases.
 * Kept free of Prisma queries so the money math is unit-testable
 * without a database.
 */

export type MoneyLine = { label: string; amount: number };

export const EXPENSE_CATEGORIES: ReadonlyArray<{ key: string; labelAr: string }> = [
  { key: 'utilities', labelAr: 'مرافق (كهرباء ومياه وإنترنت)' },
  { key: 'maintenance', labelAr: 'صيانة' },
  { key: 'supplies', labelAr: 'مستلزمات وأدوات' },
  { key: 'transport', labelAr: 'نقل ومواصلات' },
  { key: 'rent', labelAr: 'إيجار' },
  { key: 'marketing', labelAr: 'تسويق وإعلان' },
  { key: 'cleaning', labelAr: 'نظافة' },
  { key: 'security', labelAr: 'أمن وحراسة' },
  { key: 'food', labelAr: 'ضيافة ومأكولات' },
  { key: 'fees', labelAr: 'رسوم حكومية وتراخيص' },
  { key: 'other', labelAr: 'مصروفات أخرى' },
];

/** Free-text expense categories that duplicate payroll/supplier flows. */
export function expenseCategoryWarningAr(category: string): string | null {
  const c = category.trim().toLowerCase();
  if (/راتب|رواتب|أجور|اجور|salary|payroll|wage/.test(c)) {
    return 'تنبيه: هذا المصروف مصنّف كرواتب — الرواتب تُسجَّل من مسير الرواتب، وتسجيلها هنا أيضًا يضاعفها في قائمة الدخل';
  }
  if (/مورد|مشتريات|شراء|supplier|purchase/.test(c)) {
    return 'تنبيه: هذا المصروف مصنّف كمشتريات/مورد — المشتريات تُسجَّل من المشتريات، وتسجيلها هنا أيضًا يضاعفها في قائمة الدخل';
  }
  return null;
}

export function expenseCategoryLabelAr(key: string): string {
  return EXPENSE_CATEGORIES.find((category) => category.key === key)?.labelAr ?? key;
}

/** Canonical payment methods match the existing PaymentMethod enum names. */
export const PAYMENT_METHODS = ['Cash', 'Card', 'Online', 'BankTransfer'] as const;
export type CanonicalPaymentMethod = (typeof PAYMENT_METHODS)[number];

export function normalizePaymentMethod(
  value: string | null | undefined,
  fallback: CanonicalPaymentMethod = 'Cash',
): CanonicalPaymentMethod {
  if (value === null || value === undefined || String(value).trim() === '') {
    return fallback;
  }
  const key = String(value)
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '');
  const map: Record<string, CanonicalPaymentMethod> = {
    cash: 'Cash',
    card: 'Card',
    online: 'Online',
    bank: 'BankTransfer',
    banktransfer: 'BankTransfer',
    transfer: 'BankTransfer',
  };
  const normalized = map[key];
  if (!normalized) {
    throw new BadRequestException(
      `طريقة دفع غير معروفة: ${value}. الطرق المتاحة: نقدي، بطاقة، تحويل بنكي، دفع إلكتروني`,
    );
  }
  return normalized;
}

/** Cash 1100, bank transfer 1200, card/online settle via card clearing
 * 5100 (never straight out of the bank before settlement). */
export function paymentAccountCode(method: CanonicalPaymentMethod): '1100' | '1200' | '5100' {
  return method === 'Cash' ? '1100' : method === 'BankTransfer' ? '1200' : '5100';
}

export const MAX_MONEY_AMOUNT = '999999999.99';

/** Input money: at most 2 decimal places and a sane cap, Decimal-exact. */
export function assertMoneyAmount(
  value: number | string | Prisma.Decimal,
  label = 'المبلغ',
): Prisma.Decimal {
  const decimal = new Prisma.Decimal(value as never);
  if (!decimal.isFinite() || decimal.decimalPlaces() > 2 || decimal.abs().gt(MAX_MONEY_AMOUNT)) {
    throw new BadRequestException(`${label} يجب أن يكون بمنزلتين عشريتين كحد أقصى وضمن الحد المسموح`);
  }
  return decimal.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

export function toDecimal(value: number | string | Prisma.Decimal): Prisma.Decimal {
  const decimal = new Prisma.Decimal(value as never);
  if (!decimal.isFinite()) {
    throw new BadRequestException('المبلغ غير صالح');
  }
  return decimal.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

export function assertPositiveAmount(
  value: number | string | Prisma.Decimal,
  label = 'المبلغ',
): Prisma.Decimal {
  const decimal = assertMoneyAmount(value, label);
  if (decimal.lte(0)) {
    throw new BadRequestException(`${label} يجب أن يكون أكبر من صفر`);
  }
  return decimal;
}

export function assertNonNegativeAmount(
  value: number | string | Prisma.Decimal,
  label = 'المبلغ',
): Prisma.Decimal {
  const decimal = assertMoneyAmount(value, label);
  if (decimal.lt(0)) {
    throw new BadRequestException(`${label} لا يمكن أن يكون سالبًا`);
  }
  return decimal;
}

/**
 * Validate/normalize allowance & deduction lines coming from the API or
 * from stored JSON. Lines with an empty label or a negative amount are
 * rejected loudly instead of being silently dropped.
 */
export function normalizeMoneyLines(lines: unknown, label = 'البنود'): MoneyLine[] {
  if (lines === null || lines === undefined) return [];
  if (!Array.isArray(lines)) {
    throw new BadRequestException(`${label} يجب أن تكون قائمة`);
  }
  return lines.map((line, index) => {
    const row = (line ?? {}) as { label?: unknown; amount?: unknown };
    const lineLabel = typeof row.label === 'string' ? row.label.trim() : '';
    if (!lineLabel) {
      throw new BadRequestException(`${label}: البند رقم ${index + 1} بدون اسم`);
    }
    if (typeof row.amount !== 'number' && typeof row.amount !== 'string') {
      throw new BadRequestException(`${label}: مبلغ البند «${lineLabel}» غير صالح`);
    }
    const amount = assertNonNegativeAmount(row.amount as number, `مبلغ البند «${lineLabel}»`);
    return { label: lineLabel, amount: amount.toNumber() };
  });
}

export function sumMoneyLines(lines: MoneyLine[]): Prisma.Decimal {
  return lines.reduce((total, line) => total.plus(toDecimal(line.amount)), new Prisma.Decimal(0));
}

/**
 * Net monthly pay = base + allowances - deductions - absence deduction.
 * The result is floored at zero: an employee never owes the school money
 * through a payroll run; any excess deduction stays visible in the lines.
 */
export interface PayrollBreakdown {
  grossPay: Prisma.Decimal;
  totalDeductions: Prisma.Decimal;
  /** Deduction above gross: visible/carried, never silently lost. */
  excessDeduction: Prisma.Decimal;
  netPay: Prisma.Decimal;
}

export function computePayrollBreakdown(input: {
  baseSalary: number | string | Prisma.Decimal;
  allowances: MoneyLine[];
  deductions: MoneyLine[];
  absenceDeduction?: number | string | Prisma.Decimal;
}): PayrollBreakdown {
  const grossPay = assertNonNegativeAmount(input.baseSalary, 'الراتب الأساسي')
    .plus(sumMoneyLines(input.allowances))
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
  const totalDeductions = sumMoneyLines(input.deductions)
    .plus(assertNonNegativeAmount(input.absenceDeduction ?? 0, 'خصم الغياب'))
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
  const net = grossPay.minus(totalDeductions);
  return {
    grossPay,
    totalDeductions,
    excessDeduction: net.lt(0) ? net.abs() : new Prisma.Decimal(0),
    netPay: (net.lt(0) ? new Prisma.Decimal(0) : net).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP),
  };
}

export function computeNetPay(input: {
  baseSalary: number | string | Prisma.Decimal;
  allowances: MoneyLine[];
  deductions: MoneyLine[];
  absenceDeduction?: number | string | Prisma.Decimal;
}): Prisma.Decimal {
  return computePayrollBreakdown(input).netPay;
}

/** Parse an ISO date (yyyy-mm-dd or full ISO) into a UTC-midnight Date. */
export function parseDateOnly(value: string | null | undefined, label = 'التاريخ'): Date {
  if (!value || String(value).trim() === '') {
    throw new BadRequestException(`${label} مطلوب`);
  }
  const text = String(value).trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (!match) {
    throw new BadRequestException(`${label} غير صالح، استخدم صيغة YYYY-MM-DD`);
  }
  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (
    date.getUTCFullYear() !== Number(year) ||
    date.getUTCMonth() !== Number(month) - 1 ||
    date.getUTCDate() !== Number(day)
  ) {
    throw new BadRequestException(`${label} غير صالح`);
  }
  return date;
}

export function formatDateOnly(date: Date | null | undefined): string | null {
  if (!date) return null;
  return date.toISOString().slice(0, 10);
}

export function todayDateOnly(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export type PurchaseItemLine = {
  name: string;
  quantity: Prisma.Decimal;
  unitPrice: Prisma.Decimal;
  lineTotal: Prisma.Decimal;
};

/** One canonical form per supplier name inside a school. */
export function normalizeSupplierName(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Purchase lines are quantity x unit price; the server always computes
 * line totals and the purchase total (Decimal, half-up) so nobody adds
 * the invoice up by hand and the client cannot send a different total.
 */
export function normalizePurchaseItems(lines: unknown): {
  items: PurchaseItemLine[];
  total: Prisma.Decimal;
} {
  if (!Array.isArray(lines) || lines.length === 0) {
    throw new BadRequestException('أضف بندًا واحدًا على الأقل للمشتريات');
  }
  if (lines.length > 100) {
    throw new BadRequestException('عدد بنود المشتريات كبير جدًا (الحد 100 بند)');
  }
  const items = lines.map((line, index) => {
    const row = (line ?? {}) as { name?: unknown; quantity?: unknown; unitPrice?: unknown };
    const name = typeof row.name === 'string' ? row.name.trim() : '';
    if (!name) throw new BadRequestException(`بند المشتريات رقم ${index + 1} بدون اسم`);
    const quantity = new Prisma.Decimal(row.quantity as never);
    if (!quantity.isFinite() || quantity.lte(0) || quantity.decimalPlaces() > 3 || quantity.gt('999999999')) {
      throw new BadRequestException(`كمية البند «${name}» يجب أن تكون أكبر من صفر وبثلاث منازل كحد أقصى`);
    }
    // Unit price keeps 4dp and is NOT rounded to 2dp before multiplying:
    // 1000 x 0.3333 must total 333.30, not 330.00.
    const unitPriceRaw = new Prisma.Decimal(row.unitPrice as never);
    if (!unitPriceRaw.isFinite() || unitPriceRaw.lt(0) || unitPriceRaw.decimalPlaces() > 4 || unitPriceRaw.gt(MAX_MONEY_AMOUNT)) {
      throw new BadRequestException(`سعر البند «${name}» غير صالح (أربع منازل عشرية كحد أقصى)`);
    }
    const unitPrice = unitPriceRaw.toDecimalPlaces(4, Prisma.Decimal.ROUND_HALF_UP);
    const roundedQuantity = quantity.toDecimalPlaces(3, Prisma.Decimal.ROUND_HALF_UP);
    const lineTotal = roundedQuantity
      .times(unitPrice)
      .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
    return { name, quantity: roundedQuantity, unitPrice, lineTotal };
  });
  const total = items
    .reduce((sum, item) => sum.plus(item.lineTotal), new Prisma.Decimal(0))
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
  if (total.lte(0)) {
    throw new BadRequestException('إجمالي المشتريات يجب أن يكون أكبر من صفر');
  }
  return { items, total };
}
