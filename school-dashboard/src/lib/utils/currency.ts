export function formatCurrencyAmount(
  value: number | string | null | undefined,
  currency: string,
  locale: string,
): string {
  const amount = Number(value ?? 0);
  const formatted = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);

  return currency ? `${currency} ${formatted}` : formatted;
}
