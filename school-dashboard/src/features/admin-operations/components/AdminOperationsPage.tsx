'use client';

/**
 * Admin-operations hub: activities/trips/events, clinic follow-ups +
 * library, transport, HR attendance/leave/vacancies, online admissions
 * review, gate QR. Every picker is a searchable combobox; every list
 * shows computed totals; participants/manifest print through the
 * unified PrintButton layer.
 */
import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import Button from '@/components/ui/button/Button';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import { adminOpsApi } from '@/lib/api/admin-operations';
import {
  searchClassOptions, searchRouteOptions, searchStudentOptions,
} from '@/lib/api/entity-lookups';
import { PrintButton, PrintTable } from '@/features/printing';

const inputCls = 'h-11 w-full rounded-xl border border-border-light bg-surface-primary px-3 text-sm text-text-primary';
const cardCls = 'rounded-2xl border border-border-light bg-surface-primary p-4 shadow-theme-sm space-y-3';

function errMsg(e: any): string {
  return e?.response?.data?.message || e?.message || 'حدث خطأ';
}
function useAct(invalidate: string[]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (fn: () => Promise<any>) => fn(),
    onSuccess: (r: any) => {
      invalidate.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      toast.success(typeof r?.message === 'string' ? r.message : 'تم بنجاح');
    },
    onError: (e: any) => toast.error(errMsg(e)),
  });
}

export default function AdminOperationsPage() {
  const t = useTranslations('adminOperations');
  const [tab, setTab] = useState('activities');
  const tabs = ['activities', 'clinicLibrary', 'transport', 'hr', 'admissions', 'gate'];
  return (
    <div className="space-y-5" dir="rtl">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">{t('title')}</h1>
        <p className="text-sm text-text-secondary">{t('subtitle')}</p>
      </div>
      <div className="flex flex-wrap gap-2" role="tablist">
        {tabs.map((k) => (
          <Button key={k} role="tab" aria-selected={tab === k}
            variant={tab === k ? 'primary' : 'outline'} onClick={() => setTab(k)}>
            {t(`tabs.${k}`)}
          </Button>
        ))}
      </div>
      {tab === 'activities' && <ActivitiesTab />}
      {tab === 'clinicLibrary' && <ClinicLibraryTab />}
      {tab === 'transport' && <TransportTab />}
      {tab === 'hr' && <HrTab />}
      {tab === 'admissions' && <AdmissionsTab />}
      {tab === 'gate' && <GateTab />}
    </div>
  );
}

function ActivitiesTab() {
  const t = useTranslations('adminOperations');
  const locale = useLocale(); const isAr = locale.startsWith('ar');
  const act = useAct(['admin-ops-activities', 'admin-ops-participants']);
  const overview = useQuery({ queryKey: ['admin-ops-activities'], queryFn: () => adminOpsApi.activityOverview() });
  const [form, setForm] = useState<any>({ kind: 'trip', maxParticipants: 30, feeAmount: 0, requiresParentConsent: false, isTemplate: false });
  const [selected, setSelected] = useState('');
  const [classId, setClassId] = useState('');
  const [studentId, setStudentId] = useState('');
  const participants = useQuery({
    queryKey: ['admin-ops-participants', selected],
    queryFn: () => adminOpsApi.participants(selected), enabled: Boolean(selected),
  });
  const data: any = overview.data ?? {};
  const rows: any[] = participants.data?.rows ?? [];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[['totals.activities', data.totals?.activities], ['totals.upcoming', data.totals?.upcoming],
          ['totals.full', data.totals?.full], ['totals.waitlisted', data.totals?.waitlisted]].map(([k, v]: any) => (
          <div key={k} className={cardCls}><div className="text-2xl font-bold">{v ?? '—'}</div>
            <div className="text-xs text-text-secondary">{t(k)}</div></div>
        ))}
      </div>
      <div className={cardCls}>
        <h2 className="font-bold">{t('activities.create')}</h2>
        <div className="grid gap-3 md:grid-cols-4">
          <input className={inputCls} placeholder={t('activities.name')} value={form.nameAr ?? ''}
            onChange={(e) => setForm({ ...form, nameAr: e.target.value, name: e.target.value })} />
          <select className={inputCls} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
            {['activity', 'game', 'trip', 'event'].map((k) => <option key={k} value={k}>{t(`activities.kind.${k}`)}</option>)}
          </select>
          <input className={inputCls} type="date" value={form.startDate ?? ''}
            onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
          <input className={inputCls} type="number" min={1} placeholder={t('activities.capacity')}
            value={form.maxParticipants} onChange={(e) => setForm({ ...form, maxParticipants: Number(e.target.value) })} />
          <input className={inputCls} type="number" min={0} placeholder={t('activities.fee')}
            value={form.feeAmount} onChange={(e) => setForm({ ...form, feeAmount: Number(e.target.value) })} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.requiresParentConsent}
              onChange={(e) => setForm({ ...form, requiresParentConsent: e.target.checked })} />
            {t('activities.consent')}
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.isTemplate}
              onChange={(e) => setForm({ ...form, isTemplate: e.target.checked })} />
            {t('activities.template')}
          </label>
          <Button onClick={() => act.mutate(() => adminOpsApi.createActivity(form))}>{t('activities.createBtn')}</Button>
        </div>
        {(data.templates ?? []).length > 0 && (
          <div className="flex flex-wrap gap-2">
            <span className="text-sm text-text-secondary">{t('activities.fromTemplate')}:</span>
            {data.templates.map((tpl: any) => (
              <Button key={tpl.id} size="sm" variant="outline"
                onClick={() => act.mutate(() => adminOpsApi.createActivity({ fromActivityId: tpl.id }))}>
                {tpl.nameAr || tpl.name}
              </Button>
            ))}
          </div>
        )}
      </div>
      <div className={cardCls}>
        <h2 className="font-bold">{t('activities.upcoming')}</h2>
        {overview.isLoading ? <p>{t('common.loading')}</p> : (data.upcoming ?? []).length === 0
          ? <p className="text-sm text-text-secondary">{t('common.empty')}</p>
          : (data.upcoming ?? []).map((a: any) => (
            <button key={a.id} onClick={() => setSelected(a.id)}
              className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-start ${selected === a.id ? 'border-primary' : 'border-border-light'}`}>
              <span>{a.nameAr || a.name} · {t(`activities.kind.${a.kind}`)}</span>
              <span className="text-sm text-text-secondary">
                {a.registered}/{a.maxParticipants ?? '∞'} · {t('activities.waitlisted')} {a.waitlisted}
                {a.isFull ? ` · ${t('activities.full')}` : ''}
              </span>
            </button>
          ))}
      </div>
      {selected && (
        <div className={cardCls}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold">{t('activities.register')}</h2>
            <PrintButton title={t('activities.participants')} documentType="activity-participants"
              referenceId={selected}
              content={<PrintTable headers={['#', t('common.student'), t('common.code'), t('common.class'), t('common.status')]}
                rows={rows.map((r) => [r.n, r.name, r.studentCode, r.className, r.status])} />} />
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <AsyncFilterCombobox placeholder={t('common.pickClass')} searchPlaceholder={t('common.search')}
              value={classId} onChange={setClassId} loadOptions={(s) => searchClassOptions(s, isAr)} />
            <AsyncFilterCombobox placeholder={t('common.pickStudent')} searchPlaceholder={t('common.search')}
              value={studentId} onChange={setStudentId} loadOptions={(s) => searchStudentOptions(s, isAr)} />
            <Button onClick={() => act.mutate(() => adminOpsApi.bulkRegister(selected, {
              classId: classId || undefined, studentIds: studentId ? [studentId] : [],
            }))}>{t('activities.registerBtn')}</Button>
          </div>
          <Button variant="outline" onClick={() => act.mutate(() => adminOpsApi.activityAttendance(selected, {}))}>
            {t('activities.attendanceAllPresent')}
          </Button>
          <div className="space-y-1">
            {rows.map((r) => (
              <div key={r.studentId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-tertiary px-3 py-2 text-sm">
                <span>{r.n}. {r.name} · {r.className} · {r.status === 'waitlisted' ? t('activities.waitlisted') : t('activities.registered')}
                  {r.consentStatus === 'pending' ? ` · ${t('activities.consentPending')}` : ''}
                  {r.feeInvoiceId ? ` · ${t('activities.invoiced')}` : ''}</span>
                <span className="flex gap-1">
                  {r.consentStatus === 'pending' && (
                    <Button size="sm" onClick={() => act.mutate(() => adminOpsApi.consent(selected, r.studentId, true))}>
                      {t('activities.approveConsent')}</Button>
                  )}
                  <Button size="sm" variant="ghost"
                    onClick={() => act.mutate(() => adminOpsApi.cancelRegistration(selected, r.studentId))}>
                    {t('common.cancel')}</Button>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ClinicLibraryTab() {
  const t = useTranslations('adminOperations');
  const locale = useLocale(); const isAr = locale.startsWith('ar');
  const act = useAct(['admin-ops-followups', 'admin-ops-overdue']);
  const followUps = useQuery({ queryKey: ['admin-ops-followups'], queryFn: () => adminOpsApi.followUps() });
  const overdue = useQuery({ queryKey: ['admin-ops-overdue'], queryFn: () => adminOpsApi.overdue() });
  const [studentId, setStudentId] = useState('');
  const [reason, setReason] = useState('');
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [bookCode, setBookCode] = useState('');
  const [borrowStudent, setBorrowStudent] = useState('');
  const [stocktake, setStocktake] = useState<any>(null);
  const [scanCode, setScanCode] = useState('');
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className={cardCls}>
        <h2 className="font-bold">{t('clinic.followUps')}</h2>
        <div className="grid gap-2">
          <AsyncFilterCombobox placeholder={t('common.pickStudent')} searchPlaceholder={t('common.search')}
            value={studentId} onChange={setStudentId} loadOptions={(s) => searchStudentOptions(s, isAr)} />
          <input className={inputCls} placeholder={t('clinic.reason')} value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="flex gap-2">
            <input className={inputCls} type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            <Button onClick={() => act.mutate(() => adminOpsApi.createFollowUp({ studentId, reason, dueDate }))}>
              {t('clinic.add')}</Button>
          </div>
        </div>
        {(followUps.data ?? []).length === 0
          ? <p className="text-sm text-text-secondary">{t('common.empty')}</p>
          : (followUps.data ?? []).map((r: any) => (
            <div key={r.id} className="flex items-center justify-between rounded-lg bg-surface-tertiary px-3 py-2 text-sm">
              <span>{r.studentName} · {r.reason} · {String(r.dueDate).slice(0, 10)}
                {r.overdue ? ` · ${t('clinic.overdue')}` : r.dueToday ? ` · ${t('clinic.today')}` : ''}</span>
              <Button size="sm" onClick={() => act.mutate(() => adminOpsApi.closeFollowUp(r.id))}>{t('clinic.close')}</Button>
            </div>
          ))}
      </div>
      <div className="space-y-4">
        <div className={cardCls}>
          <h2 className="font-bold">{t('library.borrow')}</h2>
          <input className={inputCls} placeholder={t('library.bookCode')} value={bookCode}
            onChange={(e) => setBookCode(e.target.value)} />
          <AsyncFilterCombobox placeholder={t('common.pickStudent')} searchPlaceholder={t('common.search')}
            value={borrowStudent} onChange={setBorrowStudent} loadOptions={(s) => searchStudentOptions(s, isAr)} />
          <Button onClick={() => act.mutate(() => adminOpsApi.borrowByScan({ bookCode, studentId: borrowStudent }))}>
            {t('library.borrowBtn')}</Button>
        </div>
        <div className={cardCls}>
          <div className="flex items-center justify-between">
            <h2 className="font-bold">{t('library.overdue')} ({(overdue.data ?? []).length})</h2>
            <Button size="sm" variant="outline" onClick={() => act.mutate(() => adminOpsApi.remindOverdue())}>
              {t('library.remind')}</Button>
          </div>
          {(overdue.data ?? []).map((r: any) => (
            <div key={r.id} className="rounded-lg bg-surface-tertiary px-3 py-2 text-sm">
              {r.studentName} · {r.bookTitle} · {r.daysOverdue} {t('library.daysLate')}
            </div>
          ))}
        </div>
        <div className={cardCls}>
          <h2 className="font-bold">{t('library.stocktake')}</h2>
          {!stocktake ? (
            <Button onClick={() => act.mutate(async () => { const s = await adminOpsApi.startStocktake(); setStocktake(s); return s; })}>
              {t('library.startStocktake')}</Button>
          ) : (
            <>
              <div className="flex gap-2">
                <input className={inputCls} placeholder={t('library.bookCode')} value={scanCode}
                  onChange={(e) => setScanCode(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') act.mutate(async () => {
                      const r = await adminOpsApi.countStocktake(stocktake.id, scanCode); setScanCode(''); return r;
                    });
                  }} />
                <Button onClick={() => act.mutate(async () => {
                  const r = await adminOpsApi.countStocktake(stocktake.id, scanCode); setScanCode(''); return r;
                })}>{t('library.count')}</Button>
                <Button variant="outline" onClick={() => act.mutate(async () => {
                  const r = await adminOpsApi.closeStocktake(stocktake.id); setStocktake(r); return r;
                })}>{t('library.closeStocktake')}</Button>
              </div>
              {stocktake.summary && (
                <p className="text-sm">
                  {t('library.counted')}: {stocktake.summary.counted} · {t('library.missing')}: {stocktake.summary.missing.length}
                  {' '}· {t('library.unexpected')}: {stocktake.summary.unexpected.length}
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function TransportTab() {
  const t = useTranslations('adminOperations');
  const locale = useLocale(); const isAr = locale.startsWith('ar');
  const act = useAct(['admin-ops-manifest']);
  const [routeId, setRouteId] = useState('');
  const [classId, setClassId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [stopName, setStopName] = useState('');
  const manifest = useQuery({
    queryKey: ['admin-ops-manifest', routeId],
    queryFn: () => adminOpsApi.manifest(routeId), enabled: Boolean(routeId),
  });
  const m: any = manifest.data ?? {};
  return (
    <div className="space-y-4">
      <div className={cardCls}>
        <h2 className="font-bold">{t('transport.title')}</h2>
        <p className="text-xs text-text-secondary">{t('transport.noGps')}</p>
        <AsyncFilterCombobox placeholder={t('transport.pickRoute')} searchPlaceholder={t('common.search')}
          value={routeId} onChange={setRouteId} loadOptions={(s) => searchRouteOptions(s, isAr)} />
        {routeId && (
          <>
            <div className="flex gap-2">
              <input className={inputCls} placeholder={t('transport.stopName')} value={stopName}
                onChange={(e) => setStopName(e.target.value)} />
              <Button variant="outline" onClick={() => act.mutate(() => adminOpsApi.addStop(routeId, { name: stopName }))}>
                {t('transport.addStop')}</Button>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              <AsyncFilterCombobox placeholder={t('common.pickClass')} searchPlaceholder={t('common.search')}
                value={classId} onChange={setClassId} loadOptions={(s) => searchClassOptions(s, isAr)} />
              <AsyncFilterCombobox placeholder={t('common.pickStudent')} searchPlaceholder={t('common.search')}
                value={studentId} onChange={setStudentId} loadOptions={(s) => searchStudentOptions(s, isAr)} />
              <Button onClick={() => act.mutate(() => adminOpsApi.bulkAssign(routeId, {
                classId: classId || undefined, studentIds: studentId ? [studentId] : [],
                stopName: stopName || undefined,
              }))}>{t('transport.assign')}</Button>
            </div>
          </>
        )}
      </div>
      {routeId && m.rows && (
        <div className={cardCls}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold">{m.route?.name} · {m.assigned}/{m.capacity ?? '∞'}</h2>
            <PrintButton title={t('transport.manifest')} documentType="bus-manifest" referenceId={routeId}
              content={<PrintTable headers={['#', t('common.student'), t('common.code'), t('common.class'), t('transport.stop'), t('transport.time')]}
                rows={m.rows.map((r: any) => [r.n, r.name, r.studentCode, r.className, r.stop, r.pickupTime])} />} />
          </div>
          {(m.stops ?? []).map((s: any) => (
            <div key={s.id} className="text-sm">{s.sequence}. {s.name} {s.pickupTime ?? ''}</div>
          ))}
          {m.rows.map((r: any) => (
            <div key={r.studentId} className="rounded-lg bg-surface-tertiary px-3 py-2 text-sm">
              {r.n}. {r.name} · {r.className} · {r.stop}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function HrTab() {
  const t = useTranslations('adminOperations');
  const act = useAct(['admin-ops-attendance', 'admin-ops-vacancies', 'admin-ops-policy']);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const day = useQuery({ queryKey: ['admin-ops-attendance', date], queryFn: () => adminOpsApi.attendanceDay(date) });
  const policy = useQuery({ queryKey: ['admin-ops-policy'], queryFn: () => adminOpsApi.leavePolicy() });
  const vacancies = useQuery({ queryKey: ['admin-ops-vacancies'], queryFn: () => adminOpsApi.vacancies() });
  const [exceptions, setExceptions] = useState<Record<string, string>>({});
  const [policyForm, setPolicyForm] = useState<any>(null);
  const [vacancy, setVacancy] = useState({ title: '', department: '' });
  const [applicant, setApplicant] = useState<Record<string, string>>({});
  const rows: any[] = day.data?.rows ?? [];
  const pol = policyForm ?? policy.data ?? {};
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className={cardCls}>
        <h2 className="font-bold">{t('hr.attendance')}</h2>
        <p className="text-xs text-text-secondary">{t('hr.allPresentHint')}</p>
        <input className={inputCls} type="date" value={date}
          onChange={(e) => { setDate(e.target.value); setExceptions({}); }} />
        {rows.length === 0 ? <p className="text-sm text-text-secondary">{t('common.empty')}</p>
          : rows.map((r) => (
            <div key={r.id} className="flex items-center justify-between gap-2 rounded-lg bg-surface-tertiary px-3 py-2 text-sm">
              <span>{r.name}</span>
              <select className="h-10 rounded-lg border border-border-light px-2"
                value={exceptions[r.id] ?? r.status}
                onChange={(e) => setExceptions({ ...exceptions, [r.id]: e.target.value })}>
                {['present', 'absent', 'late', 'permission', 'leave'].map((s) => (
                  <option key={s} value={s}>{t(`hr.status.${s}`)}</option>
                ))}
              </select>
            </div>
          ))}
        <Button disabled={!rows.length} onClick={() => act.mutate(() => adminOpsApi.bulkAttendance({
          date,
          exceptions: Object.entries(exceptions).map(([employeeUserId, status]) => ({ employeeUserId, status })),
        }))}>{t('hr.saveDay')}</Button>
      </div>
      <div className="space-y-4">
        <div className={cardCls}>
          <h2 className="font-bold">{t('hr.policy')}</h2>
          <div className="grid grid-cols-3 gap-2">
            <label className="text-xs">{t('hr.workDays')}
              <input className={inputCls} type="number" value={pol.workDaysPerMonth ?? 30}
                onChange={(e) => setPolicyForm({ ...pol, workDaysPerMonth: Number(e.target.value) })} /></label>
            <label className="text-xs">{t('hr.absenceRate')}
              <input className={inputCls} type="number" step="0.25" value={pol.absenceDeductionRate ?? 1}
                onChange={(e) => setPolicyForm({ ...pol, absenceDeductionRate: Number(e.target.value) })} /></label>
            <label className="text-xs">{t('hr.lateRate')}
              <input className={inputCls} type="number" step="0.25" value={pol.lateDeductionRate ?? 0}
                onChange={(e) => setPolicyForm({ ...pol, lateDeductionRate: Number(e.target.value) })} /></label>
          </div>
          <p className="text-xs text-text-secondary">{t('hr.policyHint')}</p>
          <Button onClick={() => act.mutate(() => adminOpsApi.saveLeavePolicy({
            workDaysPerMonth: pol.workDaysPerMonth ?? 30,
            absenceDeductionRate: pol.absenceDeductionRate ?? 1,
            lateDeductionRate: pol.lateDeductionRate ?? 0,
            leaveTypes: pol.leaveTypes ?? [],
          }))}>{t('common.save')}</Button>
        </div>
        <div className={cardCls}>
          <h2 className="font-bold">{t('hr.vacancies')}</h2>
          <div className="flex gap-2">
            <input className={inputCls} placeholder={t('hr.vacancyTitle')} value={vacancy.title}
              onChange={(e) => setVacancy({ ...vacancy, title: e.target.value })} />
            <input className={inputCls} placeholder={t('hr.department')} value={vacancy.department}
              onChange={(e) => setVacancy({ ...vacancy, department: e.target.value })} />
            <Button onClick={() => act.mutate(() => adminOpsApi.createVacancy(vacancy))}>{t('common.add')}</Button>
          </div>
          {(vacancies.data ?? []).map((v: any) => (
            <div key={v.id} className="space-y-2 rounded-lg bg-surface-tertiary px-3 py-2 text-sm">
              <div className="font-semibold">{v.title} · {v.department ?? ''} · {v.applicationsCount}</div>
              {(v.applications ?? []).map((a: any) => (
                <div key={a.id} className="flex items-center justify-between">
                  <span>{a.applicantName} · {a.phone ?? ''} · {t(`hr.jobStatus.${a.status}`)}</span>
                  <select className="h-9 rounded-lg border border-border-light px-1" value={a.status}
                    onChange={(e) => act.mutate(() => adminOpsApi.jobStatus(a.id, e.target.value))}>
                    {['new', 'screening', 'interview', 'accepted', 'rejected'].map((s) => (
                      <option key={s} value={s}>{t(`hr.jobStatus.${s}`)}</option>
                    ))}
                  </select>
                </div>
              ))}
              <div className="flex gap-2">
                <input className={inputCls} placeholder={t('hr.applicantName')} value={applicant[v.id] ?? ''}
                  onChange={(e) => setApplicant({ ...applicant, [v.id]: e.target.value })} />
                <Button size="sm" variant="outline"
                  onClick={() => act.mutate(() => adminOpsApi.addJobApplication(v.id, { applicantName: applicant[v.id] }))}>
                  {t('common.add')}</Button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function AdmissionsTab() {
  const t = useTranslations('adminOperations');
  const locale = useLocale(); const isAr = locale.startsWith('ar');
  const act = useAct(['admin-ops-admissions']);
  const link = useQuery({ queryKey: ['admin-ops-admission-link'], queryFn: () => adminOpsApi.admissionLink() });
  const list = useQuery({ queryKey: ['admin-ops-admissions'], queryFn: () => adminOpsApi.admissions() });
  const [classByApp, setClassByApp] = useState<Record<string, string>>({});
  const publicUrl = link.data?.code && typeof window !== 'undefined'
    ? `${window.location.origin}/${locale}/admission/${link.data.code}` : '';
  return (
    <div className="space-y-4">
      <div className={cardCls}>
        <h2 className="font-bold">{t('admissions.link')}</h2>
        <p className="break-all text-sm text-text-secondary" dir="ltr">{publicUrl || t('common.loading')}</p>
        {publicUrl && (
          <Button size="sm" variant="outline" onClick={() => { navigator.clipboard?.writeText(publicUrl); toast.success(t('admissions.copied')); }}>
            {t('admissions.copy')}</Button>
        )}
      </div>
      <div className={cardCls}>
        <h2 className="font-bold">{t('admissions.requests')}</h2>
        {(list.data ?? []).length === 0
          ? <p className="text-sm text-text-secondary">{t('common.empty')}</p>
          : (list.data ?? []).map((r: any) => (
            <div key={r.id} className="space-y-2 rounded-lg bg-surface-tertiary px-3 py-2 text-sm">
              <div>{r.studentName} · {r.gradeName} · {r.parentName} · <span dir="ltr">{r.parentPhone}</span>
                {' '}· {r.trackingCode} · {t(`admissions.status.${r.status}`)}</div>
              {r.status !== 'converted' && r.status !== 'rejected' && (
                <div className="grid gap-2 md:grid-cols-4">
                  <AsyncFilterCombobox placeholder={t('common.pickClass')} searchPlaceholder={t('common.search')}
                    value={classByApp[r.id] ?? ''} onChange={(v) => setClassByApp({ ...classByApp, [r.id]: v })}
                    loadOptions={(s) => searchClassOptions(s, isAr)} />
                  <Button size="sm" variant="outline"
                    onClick={() => act.mutate(() => adminOpsApi.reviewAdmission(r.id, { status: 'accepted', classId: classByApp[r.id] || undefined }))}>
                    {t('admissions.accept')}</Button>
                  <Button size="sm"
                    onClick={() => act.mutate(() => adminOpsApi.convertAdmission(r.id, { classId: classByApp[r.id] || undefined }))}>
                    {t('admissions.convert')}</Button>
                  <Button size="sm" variant="ghost"
                    onClick={() => act.mutate(() => adminOpsApi.reviewAdmission(r.id, { status: 'rejected' }))}>
                    {t('admissions.reject')}</Button>
                </div>
              )}
            </div>
          ))}
      </div>
    </div>
  );
}

function GateTab() {
  const t = useTranslations('adminOperations');
  const locale = useLocale(); const isAr = locale.startsWith('ar');
  const act = useAct([]);
  const [studentId, setStudentId] = useState('');
  const [issued, setIssued] = useState('');
  const [token, setToken] = useState('');
  const [lateAfter, setLateAfter] = useState('07:30');
  const [last, setLast] = useState<any>(null);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className={cardCls}>
        <h2 className="font-bold">{t('gate.scan')}</h2>
        <input className={inputCls} placeholder={t('gate.token')} value={token} dir="ltr"
          onChange={(e) => setToken(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') act.mutate(async () => {
              const r = await adminOpsApi.gateScan(token, lateAfter); setLast(r); setToken(''); return r;
            });
          }} />
        <label className="text-xs">{t('gate.lateAfter')}
          <input className={inputCls} type="time" value={lateAfter} onChange={(e) => setLateAfter(e.target.value)} /></label>
        <Button onClick={() => act.mutate(async () => {
          const r = await adminOpsApi.gateScan(token, lateAfter); setLast(r); setToken(''); return r;
        })}>{t('gate.record')}</Button>
        {last && <p className="text-sm font-semibold">{last.name} · {last.status} · {last.time ?? ''}
          {last.alreadyRecorded ? ` · ${t('gate.already')}` : ''}</p>}
      </div>
      <div className={cardCls}>
        <h2 className="font-bold">{t('gate.issue')}</h2>
        <AsyncFilterCombobox placeholder={t('common.pickStudent')} searchPlaceholder={t('common.search')}
          value={studentId} onChange={setStudentId} loadOptions={(s) => searchStudentOptions(s, isAr)} />
        <Button disabled={!studentId} onClick={() => act.mutate(async () => {
          const r = await adminOpsApi.issueGatePass(studentId); setIssued(r.token); return r;
        })}>{t('gate.issueBtn')}</Button>
        {issued && <p className="break-all rounded-lg bg-surface-tertiary p-3 text-sm" dir="ltr">{issued}</p>}
        <p className="text-xs text-text-secondary">{t('gate.issueHint')}</p>
      </div>
    </div>
  );
}
