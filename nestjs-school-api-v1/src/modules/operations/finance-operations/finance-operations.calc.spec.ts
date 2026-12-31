import {
  assertMoneyAmount,
  computeNetPay,
  computePayrollBreakdown,
  expenseCategoryWarningAr,
  normalizeMoneyLines,
  normalizePurchaseItems,
  normalizeSupplierName,
  normalizePaymentMethod,
  parseDateOnly,
  paymentAccountCode,
} from './finance-operations.calc';

describe('finance-operations calc', () => {
  describe('computeNetPay', () => {
    it('base + allowances - deductions - absence', () => {
      const net = computeNetPay({
        baseSalary: 5000,
        allowances: [
          { label: 'بدل سكن', amount: 1000 },
          { label: 'بدل نقل', amount: 250.5 },
        ],
        deductions: [{ label: 'تأمينات', amount: 300 }],
        absenceDeduction: 100,
      });
      expect(net.toNumber()).toBe(5850.5);
    });

    it('floors at zero when deductions exceed pay', () => {
      const net = computeNetPay({
        baseSalary: 1000,
        allowances: [],
        deductions: [{ label: 'سلفة', amount: 1500 }],
      });
      expect(net.toNumber()).toBe(0);
    });

    it('month adjustment: extra deduction line changes net without touching base', () => {
      const structure = {
        baseSalary: 4000,
        allowances: [{ label: 'بدل', amount: 500 }],
        deductions: [] as Array<{ label: string; amount: number }>,
      };
      expect(computeNetPay(structure).toNumber()).toBe(4500);
      const adjusted = computeNetPay({
        ...structure,
        deductions: [{ label: 'خصم شهر واحد', amount: 200 }],
      });
      expect(adjusted.toNumber()).toBe(4300);
      // The structure itself is unchanged by the monthly adjustment.
      expect(computeNetPay(structure).toNumber()).toBe(4500);
    });

    it('rejects negative base salary', () => {
      expect(() => computeNetPay({ baseSalary: -1, allowances: [], deductions: [] })).toThrow();
    });

    it('rejects money with more than 2 decimals instead of silently rounding input', () => {
      expect(() =>
        computeNetPay({ baseSalary: '1000.005', allowances: [], deductions: [] }),
      ).toThrow();
      expect(() => assertMoneyAmount('1000000000.00')).toThrow();
    });

    it('excess deduction is visible, never silently lost', () => {
      const breakdown = computePayrollBreakdown({
        baseSalary: 1000,
        allowances: [],
        deductions: [{ label: 'سلفة', amount: 1500 }],
      });
      expect(breakdown.grossPay.toNumber()).toBe(1000);
      expect(breakdown.totalDeductions.toNumber()).toBe(1500);
      expect(breakdown.excessDeduction.toNumber()).toBe(500);
      expect(breakdown.netPay.toNumber()).toBe(0);
    });
  });

  describe('normalizeMoneyLines', () => {
    it('accepts stored JSON lines and trims labels', () => {
      expect(normalizeMoneyLines([{ label: ' بدل ', amount: '100' }])).toEqual([
        { label: 'بدل', amount: 100 },
      ]);
    });

    it('rejects a line without a label instead of dropping it silently', () => {
      expect(() => normalizeMoneyLines([{ label: '', amount: 100 }])).toThrow();
    });

    it('rejects negative line amounts', () => {
      expect(() => normalizeMoneyLines([{ label: 'خصم', amount: -5 }])).toThrow();
    });

    it('treats null/undefined as no lines', () => {
      expect(normalizeMoneyLines(null)).toEqual([]);
      expect(normalizeMoneyLines(undefined)).toEqual([]);
    });
  });

  describe('normalizePaymentMethod', () => {
    it('normalizes frontend variants to canonical enum names', () => {
      expect(normalizePaymentMethod('cash')).toBe('Cash');
      expect(normalizePaymentMethod('BANK')).toBe('BankTransfer');
      expect(normalizePaymentMethod('bank_transfer')).toBe('BankTransfer');
      expect(normalizePaymentMethod('Card')).toBe('Card');
      expect(normalizePaymentMethod('online')).toBe('Online');
    });

    it('uses the fallback when empty and rejects unknown methods', () => {
      expect(normalizePaymentMethod(undefined)).toBe('Cash');
      expect(normalizePaymentMethod('', 'BankTransfer')).toBe('BankTransfer');
      expect(() => normalizePaymentMethod('cheque')).toThrow();
    });

    it('cash credits the drawer, bank transfer the bank, card/online card clearing', () => {
      expect(paymentAccountCode('Cash')).toBe('1100');
      expect(paymentAccountCode('BankTransfer')).toBe('1200');
      expect(paymentAccountCode('Card')).toBe('5100');
      expect(paymentAccountCode('Online')).toBe('5100');
    });

    it('warns when a free-text expense category duplicates payroll or suppliers', () => {
      expect(expenseCategoryWarningAr('رواتب إضافية')).toContain('مسير الرواتب');
      expect(expenseCategoryWarningAr('مشتريات مورد')).toContain('المشتريات');
      expect(expenseCategoryWarningAr('utilities')).toBeNull();
    });
  });

  describe('parseDateOnly', () => {
    it('parses yyyy-mm-dd as UTC midnight', () => {
      expect(parseDateOnly('2026-12-05').toISOString()).toBe('2026-12-05T00:00:00.000Z');
    });

    it('rejects impossible dates', () => {
      expect(() => parseDateOnly('2026-02-30')).toThrow();
      expect(() => parseDateOnly('not-a-date')).toThrow();
      expect(() => parseDateOnly('')).toThrow();
    });
  });
});

describe('purchase items and suppliers', () => {
  it('computes quantity x unit price totals server-side', () => {
    const { items, total } = normalizePurchaseItems([
      { name: 'ورق A4', quantity: 10, unitPrice: 120.5 },
      { name: 'حبر', quantity: 2.5, unitPrice: 80 },
    ]);
    expect(items.map((item) => item.lineTotal.toNumber())).toEqual([1205, 200]);
    expect(total.toNumber()).toBe(1405);
  });

  it('rejects empty items, nameless lines and non-positive quantities in Arabic', () => {
    expect(() => normalizePurchaseItems([])).toThrow('بندًا واحدًا');
    expect(() => normalizePurchaseItems([{ name: ' ', quantity: 1, unitPrice: 5 }])).toThrow(
      'بدون اسم',
    );
    expect(() => normalizePurchaseItems([{ name: 'ورق', quantity: 0, unitPrice: 5 }])).toThrow(
      'أكبر من صفر',
    );
    expect(() => normalizePurchaseItems([{ name: 'ورق', quantity: 1, unitPrice: 0 }])).toThrow(
      'أكبر من صفر',
    );
  });

  it('normalizes supplier names so the same supplier is not duplicated', () => {
    expect(normalizeSupplierName('  مكتبة   النور ')).toBe(normalizeSupplierName('مكتبة النور'));
    expect(normalizeSupplierName('Al Noor  Co')).toBe('al noor co');
  });

  describe('normalizePurchaseItems', () => {
    it('does not round a 4-decimal unit price before multiplying', () => {
      const { items, total } = normalizePurchaseItems([
        { name: 'ورق', quantity: 1000, unitPrice: 0.3333 },
      ]);
      expect(items[0].unitPrice.toString()).toBe('0.3333');
      expect(total.toNumber()).toBe(333.3);
    });
  });
});
