'use client';

/**
 * Print identity settings: set the school name, logo, contact,
 * license, signatures and footer once — every certificate, receipt
 * and report then prints with the same identity. Live preview on
 * the side renders the real ReportShell with the draft values.
 */
import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Loader2,
  Lock,
  Plus,
  Save,
  Stamp,
  Trash2,
} from 'lucide-react';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import {
  printingApi,
  printingErrorStatus,
  printingServerMessage,
  type PrintIdentity,
} from '@/lib/api/printing';
import { printIdentityQueryKey } from '../usePrintIdentity';
import { PrintTable, ReportShell } from './ReportShell';

const cardClass =
  'rounded-2xl border border-border-light bg-surface-primary p-4 shadow-theme-sm sm:p-5';

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="form-label">{label}</span>
      {children}
      {hint ? <span className="block text-xs text-text-muted">{hint}</span> : null}
    </label>
  );
}

export default function IdentitySettingsPage() {
  const t = useTranslations('printing');
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<PrintIdentity | null>(null);
  const [logoBroken, setLogoBroken] = useState(false);

  const identityQuery = useQuery({
    queryKey: printIdentityQueryKey,
    queryFn: () => printingApi.getIdentity(),
    retry: 1,
  });
  const pdfQuery = useQuery({
    queryKey: ['printing', 'pdf-capability'],
    queryFn: () => printingApi.getPdfCapability(),
    retry: 0,
    staleTime: 10 * 60 * 1000,
  });

  // Draft edits overlay the fetched identity; no effect syncing.
  const effectiveDraft = draft ?? identityQuery.data ?? null;
  const dirty = useMemo(
    () =>
      draft !== null &&
      identityQuery.data !== undefined &&
      JSON.stringify(draft) !== JSON.stringify(identityQuery.data),
    [draft, identityQuery.data],
  );

  const saveMutation = useMutation({
    mutationFn: (identity: PrintIdentity) => printingApi.updateIdentity(identity),
    onSuccess: async (saved) => {
      setDraft(saved);
      queryClient.setQueryData(printIdentityQueryKey, saved);
      await queryClient.invalidateQueries({ queryKey: printIdentityQueryKey });
      toast.success(t('identity.saveSuccess'));
    },
    onError: (error) =>
      toast.error(printingServerMessage(error) ?? t('identity.saveError')),
  });

  if (identityQuery.isLoading) {
    return (
      <div className={`${cardClass} flex flex-col items-center gap-3 p-16`}>
        <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden />
        <p className="text-sm text-text-secondary">{t('common.loading')}</p>
      </div>
    );
  }

  if (identityQuery.isError || !effectiveDraft) {
    const forbidden = printingErrorStatus(identityQuery.error) === 403;
    return (
      <div className={`${cardClass} flex flex-col items-center gap-3 p-12 text-center`}>
        {forbidden ? (
          <Lock className="h-10 w-10 text-text-muted" aria-hidden />
        ) : (
          <AlertTriangle className="h-10 w-10 text-error-600" aria-hidden />
        )}
        <p className="text-base font-bold text-text-primary">
          {forbidden ? t('common.forbiddenTitle') : t('common.loadErrorTitle')}
        </p>
        <p className="max-w-md text-sm text-text-secondary">
          {forbidden
            ? t('common.forbiddenBody')
            : (printingServerMessage(identityQuery.error) ?? t('common.loadErrorBody'))}
        </p>
        {!forbidden ? (
          <Button variant="outline" onClick={() => void identityQuery.refetch()}>
            {t('common.retry')}
          </Button>
        ) : null}
      </div>
    );
  }

  const form = effectiveDraft;
  const setSchool = (patch: Partial<PrintIdentity['school']>) => {
    setLogoBroken(false);
    setDraft({ ...form, school: { ...form.school, ...patch } });
  };
  const setSettings = (patch: Partial<PrintIdentity['settings']>) =>
    setDraft({ ...form, settings: { ...form.settings, ...patch } });
  const setSignature = (index: number, patch: { role?: string; name?: string }) =>
    setSettings({
      signatures: form.settings.signatures.map((sig, i) =>
        i === index ? { ...sig, ...patch } : sig,
      ),
    });

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="space-y-5">
        {/* School identity */}
        <section className={cardClass}>
          <h2 className="mb-4 flex items-center gap-2 text-base font-extrabold text-text-primary">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
              <Stamp className="h-5 w-5" aria-hidden />
            </span>
            {t('identity.schoolSection')}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('identity.nameAr')}>
              <Input
                value={form.school.nameAr}
                onChange={(e) => setSchool({ nameAr: e.target.value })}
                dir="rtl"
              />
            </Field>
            <Field label={t('identity.name')}>
              <Input
                value={form.school.name}
                onChange={(e) => setSchool({ name: e.target.value })}
                dir="ltr"
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label={t('identity.logo')} hint={t('identity.logoHint')}>
                <Input
                  value={form.school.logo}
                  onChange={(e) => setSchool({ logo: e.target.value })}
                  dir="ltr"
                  placeholder="https://…"
                  inputMode="url"
                />
              </Field>
              {form.school.logo && !logoBroken ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={form.school.logo}
                  alt=""
                  className="mt-2 h-16 w-16 rounded-xl border border-border-light object-contain p-1"
                  onError={() => setLogoBroken(true)}
                />
              ) : null}
              {form.school.logo && logoBroken ? (
                <p className="mt-2 text-sm font-medium text-warning-700 dark:text-warning-300">
                  {t('identity.logoBroken')}
                </p>
              ) : null}
            </div>
            <div className="sm:col-span-2">
              <Field label={t('identity.address')}>
                <Input
                  value={form.school.address}
                  onChange={(e) => setSchool({ address: e.target.value })}
                />
              </Field>
            </div>
            <Field label={t('identity.phone')}>
              <Input
                value={form.school.phone}
                onChange={(e) => setSchool({ phone: e.target.value })}
                dir="ltr"
                inputMode="tel"
              />
            </Field>
            <Field label={t('identity.email')}>
              <Input
                value={form.school.email}
                onChange={(e) => setSchool({ email: e.target.value })}
                dir="ltr"
                inputMode="email"
              />
            </Field>
            <Field label={t('identity.website')}>
              <Input
                value={form.school.website}
                onChange={(e) => setSchool({ website: e.target.value })}
                dir="ltr"
                inputMode="url"
              />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label={t('identity.countryCode')}>
                <Input
                  value={form.school.countryCode}
                  onChange={(e) => setSchool({ countryCode: e.target.value.toUpperCase() })}
                  dir="ltr"
                  maxLength={3}
                />
              </Field>
              <Field label={t('identity.currency')}>
                <Input
                  value={form.school.currency}
                  onChange={(e) => setSchool({ currency: e.target.value.toUpperCase() })}
                  dir="ltr"
                  maxLength={3}
                />
              </Field>
            </div>
          </div>
        </section>

        {/* Document settings */}
        <section className={cardClass}>
          <h2 className="mb-4 text-base font-extrabold text-text-primary">
            {t('identity.settingsSection')}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('identity.licenseNumber')}>
              <Input
                value={form.settings.licenseNumber}
                onChange={(e) => setSettings({ licenseNumber: e.target.value })}
              />
            </Field>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 self-end text-sm font-medium text-text-primary">
              <input
                type="checkbox"
                className="h-5 w-5 accent-[var(--color-primary)]"
                checked={form.settings.showPrintedBy}
                onChange={(e) => setSettings({ showPrintedBy: e.target.checked })}
              />
              {t('identity.showPrintedBy')}
            </label>
            <div className="sm:col-span-2">
              <Field label={t('identity.footerNote')} hint={t('identity.footerNoteHint')}>
                <Input
                  value={form.settings.footerNote}
                  onChange={(e) => setSettings({ footerNote: e.target.value })}
                />
              </Field>
            </div>
          </div>

          <div className="mt-6">
            <p className="form-label">{t('identity.signatures')}</p>
            <p className="mb-3 mt-1 text-xs text-text-muted">{t('identity.signaturesHint')}</p>
            {form.settings.signatures.length === 0 ? (
              <p className="mb-3 text-sm text-text-secondary">{t('identity.noSignatures')}</p>
            ) : (
              <div className="space-y-2.5">
                {form.settings.signatures.map((signature, index) => (
                  <div key={index} className="flex flex-wrap items-center gap-2">
                    <div className="min-w-40 flex-1">
                      <Input
                        value={signature.role}
                        onChange={(e) => setSignature(index, { role: e.target.value })}
                        placeholder={t('identity.signatureRole')}
                        aria-label={t('identity.signatureRole')}
                      />
                    </div>
                    <div className="min-w-40 flex-1">
                      <Input
                        value={signature.name}
                        onChange={(e) => setSignature(index, { name: e.target.value })}
                        placeholder={t('identity.signatureName')}
                        aria-label={t('identity.signatureName')}
                      />
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={t('identity.removeSignature')}
                      onClick={() =>
                        setSettings({
                          signatures: form.settings.signatures.filter(
                            (_, i) => i !== index,
                          ),
                        })
                      }
                      startIcon={<Trash2 className="h-4 w-4" aria-hidden />}
                    >
                      {t('identity.removeSignature')}
                    </Button>
                  </div>
                ))}
              </div>
            )}
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              disabled={form.settings.signatures.length >= 4}
              onClick={() =>
                setSettings({
                  signatures: [...form.settings.signatures, { role: '', name: '' }],
                })
              }
              startIcon={<Plus className="h-4 w-4" aria-hidden />}
            >
              {t('identity.addSignature')}
            </Button>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-border-light pt-4">
            <Button
              onClick={() =>
                saveMutation.mutate({
                  ...form,
                  settings: {
                    ...form.settings,
                    signatures: form.settings.signatures.filter(
                      (sig) => sig.role.trim() || sig.name.trim(),
                    ),
                  },
                })
              }
              disabled={!dirty || saveMutation.isPending}
              isLoading={saveMutation.isPending}
              startIcon={saveMutation.isPending ? undefined : <Save className="h-4 w-4" aria-hidden />}
            >
              {saveMutation.isPending ? t('common.saving') : t('common.save')}
            </Button>
            {dirty ? (
              <p className="text-sm font-medium text-warning-700 dark:text-warning-300">
                {t('identity.unsaved')}
              </p>
            ) : null}
          </div>
        </section>

        {/* Honest server-PDF capability */}
        <section className={cardClass}>
          <h2 className="mb-2 text-base font-extrabold text-text-primary">
            {t('identity.pdfCapabilityTitle')}
          </h2>
          <p className="text-sm text-text-secondary">
            {pdfQuery.isLoading
              ? t('common.loading')
              : pdfQuery.data?.serverPdf
                ? t('identity.pdfServerReady')
                : pdfQuery.data?.reasonAr || t('identity.pdfBrowserOnly')}
          </p>
        </section>
      </div>

      {/* Live preview with the draft identity */}
      <section className="xl:sticky xl:top-4">
        <p className="form-label mb-2">{t('identity.previewTitle')}</p>
        <div className="overflow-auto rounded-2xl bg-gray-200 p-3 dark:bg-gray-800 sm:p-5">
          <div
            className="mx-auto bg-white shadow-lg"
            style={{ width: '210mm', maxWidth: 'none', padding: '12mm', zoom: 0.72 }}
          >
            <ReportShell
              identity={form}
              title={t('identity.previewDocTitle')}
              contextLines={[t('identity.previewContext')]}
              overview={[
                { label: t('identity.previewStudent'), value: '32' },
                { label: t('identity.previewPercent'), value: '86%' },
              ]}
            >
              <PrintTable
                headers={[
                  t('identity.previewStudent'),
                  t('identity.previewTotal'),
                  t('identity.previewPercent'),
                ]}
                align={['start', 'center', 'center']}
                rows={[
                  [t('identity.previewSampleName'), '425 / 500', '85%'],
                  [t('identity.previewSampleName'), '460 / 500', '92%'],
                ]}
              />
            </ReportShell>
          </div>
        </div>
        <p className="mt-2 text-xs text-text-muted">{t('identity.previewSampleNote')}</p>
      </section>
    </div>
  );
}
