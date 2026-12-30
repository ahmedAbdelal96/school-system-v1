import {
  computeNetPay,
  normalizeMoneyLines,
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

    it('rounds to 2 decimals half-up', () => {
      const net = computeNetPay({
        baseSalary: '1000.005',
        allowances: [],
        deductions: [],
      });
      expect(net.toNumber()).toBe(1000.01);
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

    it('cash credits the drawer, everything else credits the bank', () => {
      expect(paymentAccountCode('Cash')).toBe('1100');
      expect(paymentAccountCode('BankTransfer')).toBe('1200');
      expect(paymentAccountCode('Card')).toBe('1200');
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
