import { Prisma } from '@prisma/client';

/** Original invoice charge before separately recorded debit/credit adjustments. */
export function originalInvoiceAmount(invoice: {
  totalAmount: Prisma.Decimal | number | string;
  financialIdentitySnapshot?: Prisma.JsonValue | null;
  adjustments?: Array<{ type: string; amount: Prisma.Decimal | number | string }>;
}): Prisma.Decimal {
  const snapshot = invoice.financialIdentitySnapshot;
  if (snapshot && typeof snapshot === 'object' && !Array.isArray(snapshot)) {
    const gross = snapshot.grossAmount;
    if ((typeof gross === 'number' || typeof gross === 'string') && String(gross).trim()) {
      const amount = new Prisma.Decimal(gross);
      if (amount.isFinite() && amount.gte(0)) return amount;
    }
  }
  // Non-snapshot invoices store the current adjusted total. Undo the separate
  // adjustment events so they are not applied a second time in a statement.
  return (invoice.adjustments ?? []).reduce(
    (amount, adjustment) => adjustment.type === 'Credit'
      ? amount.plus(adjustment.amount) : amount.minus(adjustment.amount),
    new Prisma.Decimal(invoice.totalAmount),
  );
}
