'use client';

/**
 * Tax settings next to the print identity: country, VAT number/rate,
 * Saudi vs non-Saudi treatment, and ETA seller data.
 *
 * Honesty rules: ETA submission is shown as «غير مفعّل» unless the
 * server itself reports it enabled; this screen never flips that
 * flag and never asks for keys/certificates — later activation is a
 * server-side credential setup by technical administration, and the
 * copy says so. Saving here only prepares invoice data / ETA JSON
 * export; it is not official approval from any authority.
 */
import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Info, Landmark, ReceiptText, Save } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import { SearchableCombobox } from '@/components/ui/searchable-combobox';
import {
  yearCloseTaxApi,
  yearCloseTaxErrorStatus,
  yearCloseTaxServerMessage,
  type TaxSettings,
} from '@/lib/api/year-close-tax';
import { ErrorCard, Field, LoadingCard, cardClass } from './shared';

const COUNTRY_CODES = ['EG', 'SA', 'AE', 'KW', 'QA', 'OM', 'BH', 'GULF'] as const;
const TREATMENTS = ['standard', 'zero', 'exempt'] as const;

export const taxSettingsQueryKey = ['printing', 'tax-settings'] as const;

export default function TaxSettingsPage() {
  const t = useTranslations('printing');
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<TaxSettings | null>(null);

  const settingsQuery = useQuery({
    queryKey: taxSettingsQueryKey,
    queryFn: () => yearCloseTaxApi.getTaxSettings(),
    retry: 1,
  });

  // Draft edits overlay the fetched settings; no effect syncing.
  const form = draft ?? settingsQuery.data ?? null;
  const dirty = useMemo(
    () =>
      draft !== null &&
      settingsQuery.data !== undefined &&
      JSON.stringify(draft) !== JSON.stringify(settingsQuery.data),
    [draft, settingsQuery.data],
  );

  const saveMutation = useMutation({
    mutationFn: (settings: TaxSettings) =>
      yearCloseTaxApi.updateTaxSettings(settings),
    onSuccess: async (saved) => {
      setDraft(saved);
      queryClient.setQueryData(taxSettingsQueryKey, saved);
      await queryClient.invalidateQueries({ queryKey: taxSettingsQueryKey });
      toast.success(t('tax.saved'));
    },
    onError: (error) =>
      toast.error(yearCloseTaxServerMessage(error) ?? t('tax.saveError')),
  });

  if (settingsQuery.isLoading) {
    return <LoadingCard label={t('common.loading')} />;
  }
  if (settingsQuery.isError || !form) {
    const forbidden = yearCloseTaxErrorStatus(settingsQuery.error) === 403;
    return (
      <ErrorCard
        title={forbidden ? t('common.forbiddenTitle') : t('common.loadErrorTitle')}
        body={
          forbidden
            ? t('common.forbiddenBody')
            : (yearCloseTaxServerMessage(settingsQuery.error) ??
              t('common.loadErrorBody'))
        }
        retryLabel={t('common.retry')}
        onRetry={() => void settingsQuery.refetch()}
        forbidden={forbidden}
      />
    );
  }

  const set = (patch: Partial<TaxSettings>) => setDraft({ ...form, ...patch });
  const setEta = (patch: Partial<TaxSettings['eta']>) =>
    setDraft({ ...form, eta: { ...form.eta, ...patch } });

  const countryOptions = [
    ...COUNTRY_CODES.map((code) => ({
      value: code,
      label: t(`tax.countries.${code}` as never),
      description: code,
    })),
    // Preserve an unknown server value instead of silently dropping it.
    ...(form.country &&
    !(COUNTRY_CODES as readonly string[]).includes(form.country)
      ? [{ value: form.country, label: form.country, description: form.country }]
      : []),
  ];

  const treatmentOptions = (current: string) => [
    ...TREATMENTS.map((value) => ({
      value,
      label: t(`tax.treatments.${value}` as never),
    })),
    ...(current && !(TREATMENTS as readonly string[]).includes(current)
      ? [{ value: current, label: current }]
      : []),
  ];

  const save = () => {
    if (
      form.vatRate != null &&
      (Number.isNaN(form.vatRate) || form.vatRate < 0 || form.vatRate > 100)
    ) {
      toast.error(t('tax.invalidVatRate'));
      return;
    }
    saveMutation.mutate(form);
  };

  const etaEnabled = form.eta.enabled;

  return (
    <div className="space-y-5">
      <section className={cardClass}>
        <div className="grid gap-4 md:grid-cols-[minmax(0,360px)_1fr] md:items-end">
          <Field label={t('tax.country')}>
            <SearchableCombobox
              value={form.country}
              options={countryOptions}
              placeholder={t('tax.countryPlaceholder')}
              searchPlaceholder={t('tax.countrySearch')}
              emptyText={t('tax.countryEmpty')}
              onChange={(value) => set({ country: value })}
            />
          </Field>
          <p className="text-sm text-text-secondary">{t('tax.description')}</p>
        </div>
      </section>

      <section className={cardClass}>
        <div className="mb-4 flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ReceiptText className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h2 className="text-lg font-bold text-text-primary">
              {t('tax.zatcaTitle')}
            </h2>
            <p className="text-sm text-text-secondary">{t('tax.zatcaSubtitle')}</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('tax.vatNumber')} hint={t('tax.vatNumberHint')}>
            <Input
              value={form.vatNumber}
              dir="ltr"
              inputMode="numeric"
              onChange={(e) => set({ vatNumber: e.target.value })}
            />
          </Field>
          <Field label={t('tax.vatRate')} hint={t('tax.vatRateHint')}>
            <Input
              type="number"
              min={0}
              max={100}
              step="0.01"
              inputMode="decimal"
              value={form.vatRate ?? ''}
              onChange={(e) =>
                set({
                  vatRate: e.target.value === '' ? null : Number(e.target.value),
                })
              }
            />
          </Field>
          <Field label={t('tax.saudiTreatment')} hint={t('tax.treatmentHint')}>
            <SearchableCombobox
              value={form.saudiTreatment}
              options={treatmentOptions(form.saudiTreatment)}
              placeholder={t('tax.treatmentPlaceholder')}
              searchPlaceholder={t('tax.treatmentSearch')}
              emptyText={t('tax.treatmentEmpty')}
              onChange={(value) => set({ saudiTreatment: value })}
            />
          </Field>
          <Field label={t('tax.nonSaudiTreatment')} hint={t('tax.treatmentHint')}>
            <SearchableCombobox
              value={form.nonSaudiTreatment}
              options={treatmentOptions(form.nonSaudiTreatment)}
              placeholder={t('tax.treatmentPlaceholder')}
              searchPlaceholder={t('tax.treatmentSearch')}
              emptyText={t('tax.treatmentEmpty')}
              onChange={(value) => set({ nonSaudiTreatment: value })}
            />
          </Field>
        </div>
      </section>

      <section className={cardClass}>
        <div className="mb-4 flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Landmark className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h2 className="text-lg font-bold text-text-primary">{t('tax.etaTitle')}</h2>
            <p className="text-sm text-text-secondary">{t('tax.etaSubtitle')}</p>
          </div>
          <span
            className={`ms-auto shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
              etaEnabled
                ? 'bg-success-100 text-success-800 dark:bg-success-900 dark:text-success-100'
                : 'bg-warning-100 text-warning-800 dark:bg-warning-900 dark:text-warning-100'
            }`}
            role="status"
          >
            {etaEnabled ? t('tax.etaStatusOn') : t('tax.etaStatusOff')}
          </span>
        </div>

        {!etaEnabled ? (
          <div className="mb-4 flex items-start gap-3 rounded-xl border border-warning-300 bg-warning-50 p-4 dark:border-warning-700 dark:bg-warning-950">
            <Info
              className="mt-0.5 h-5 w-5 shrink-0 text-warning-700 dark:text-warning-300"
              aria-hidden
            />
            <div>
              <p className="font-bold text-warning-900 dark:text-warning-50">
                {t('tax.etaNotEnabledTitle')}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-warning-800 dark:text-warning-100">
                {t('tax.etaNotEnabledBody')}
              </p>
            </div>
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('tax.sellerTaxId')}>
            <Input
              value={form.eta.sellerTaxId}
              dir="ltr"
              inputMode="numeric"
              onChange={(e) => setEta({ sellerTaxId: e.target.value })}
            />
          </Field>
          <Field label={t('tax.sellerNameAr')}>
            <Input
              value={form.eta.sellerNameAr}
              onChange={(e) => setEta({ sellerNameAr: e.target.value })}
            />
          </Field>
          <Field label={t('tax.activityCode')}>
            <Input
              value={form.eta.activityCode}
              dir="ltr"
              onChange={(e) => setEta({ activityCode: e.target.value })}
            />
          </Field>
          <Field label={t('tax.branchCode')}>
            <Input
              value={form.eta.branchCode}
              dir="ltr"
              onChange={(e) => setEta({ branchCode: e.target.value })}
            />
          </Field>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-end gap-3">
        {dirty ? (
          <span className="text-xs font-medium text-warning-700 dark:text-warning-300">
            {t('tax.unsaved')}
          </span>
        ) : null}
        <Button
          size="lg"
          isLoading={saveMutation.isPending}
          startIcon={<Save className="h-4 w-4" />}
          onClick={save}
        >
          {saveMutation.isPending ? t('tax.saving') : t('tax.save')}
        </Button>
      </div>
    </div>
  );
}
