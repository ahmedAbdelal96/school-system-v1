'use client';

import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import Button from '@/components/ui/button/Button';
import { adminOpsApi } from '@/lib/api/admin-operations';

const inputCls = 'h-11 w-full rounded-xl border border-border-light bg-surface-primary px-3 text-sm';

export default function PublicAdmissionPage({ code }: { code: string }) {
  const t = useTranslations('adminOperations');
  const info = useQuery({ queryKey: ['public-admission', code], queryFn: () => adminOpsApi.publicAdmissionInfo(code) });
  const [form, setForm] = useState<any>({});
  const [tracking, setTracking] = useState('');
  const [statusPhone, setStatusPhone] = useState('');
  const [status, setStatus] = useState<any>(null);
  const submit = useMutation({
    mutationFn: () => adminOpsApi.submitAdmission(code, form),
    onSuccess: (r: any) => { setTracking(r.trackingCode); toast.success(t('public.thanks')); },
    onError: (e: any) => toast.error(e?.response?.data?.message || e?.message),
  });
  if (info.isError) return <div className="mx-auto max-w-lg p-6 text-center">{t('public.invalid')}</div>;
  return (
    <div className="mx-auto max-w-lg space-y-4 p-4" dir="rtl">
      <div className="rounded-2xl border border-border-light bg-surface-primary p-5 shadow-theme-sm space-y-3">
        <h1 className="text-xl font-bold">{info.data?.schoolName} — {t('public.title')}</h1>
        <p className="text-sm text-text-secondary">{t('public.subtitle')}</p>
        {tracking ? (
          <p className="rounded-xl bg-surface-tertiary p-4 text-center font-bold">
            {t('public.thanks')} · {t('public.tracking')}: {tracking}
          </p>
        ) : (
          <>
            <input className={inputCls} placeholder={t('public.parentName')}
              onChange={(e) => setForm({ ...form, parentName: e.target.value })} />
            <input className={inputCls} placeholder={t('public.parentPhone')} dir="ltr"
              onChange={(e) => setForm({ ...form, parentPhone: e.target.value })} />
            <input className={inputCls} placeholder={t('public.parentEmail')} dir="ltr"
              onChange={(e) => setForm({ ...form, parentEmail: e.target.value })} />
            <input className={inputCls} placeholder={t('public.studentName')}
              onChange={(e) => setForm({ ...form, studentName: e.target.value })} />
            <label className="block text-xs">{t('public.birthDate')}
              <input className={inputCls} type="date"
                onChange={(e) => setForm({ ...form, birthDate: e.target.value })} /></label>
            <select className={inputCls} defaultValue=""
              onChange={(e) => setForm({ ...form, gradeLevelId: e.target.value || undefined })}>
              <option value="">{t('public.grade')}</option>
              {(info.data?.grades ?? []).map((g: any) => (
                <option key={g.id} value={g.id}>{g.nameAr || g.name}</option>
              ))}
            </select>
            {/* honeypot */}
            <input className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true"
              onChange={(e) => setForm({ ...form, website: e.target.value })} />
            <Button className="w-full" disabled={submit.isPending} onClick={() => submit.mutate()}>
              {t('public.submit')}</Button>
          </>
        )}
      </div>
      <div className="rounded-2xl border border-border-light bg-surface-primary p-5 shadow-theme-sm space-y-3">
        <h2 className="font-bold">{t('public.checkStatus')}</h2>
        <input className={inputCls} placeholder={t('public.tracking')} dir="ltr"
          onChange={(e) => setTracking(e.target.value)} />
        <input className={inputCls} placeholder={t('public.parentPhone')} dir="ltr"
          onChange={(e) => setStatusPhone(e.target.value)} />
        <Button variant="outline" onClick={async () => {
          try { setStatus(await adminOpsApi.admissionStatus(code, tracking, statusPhone)); }
          catch (e: any) { toast.error(e?.response?.data?.message || e?.message); }
        }}>{t('public.statusBtn')}</Button>
        {status && <p className="text-sm font-semibold">{status.studentName} · {t(`admissions.status.${status.status}`)}</p>}
      </div>
    </div>
  );
}
