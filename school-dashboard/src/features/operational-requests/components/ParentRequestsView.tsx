'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { CalendarDays, Clock3, FilePlus2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { TimePicker } from '@/components/ui/time-picker';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ChildSelector } from '@/features/parent-dashboard/components/ChildSelector';
import { useParentContext } from '@/features/parent-dashboard/context/ParentContext';
import { useParentRequestMutations, useParentRequests } from '../hooks/use-operational-requests';
import { RequestStatusBadge } from './RequestStatusBadge';
import { StudentNameWithCode } from '@/components/common/StudentNameWithCode';

export function ParentRequestsView() {
  const t = useTranslations('operationalRequests');
  const locale = useLocale();
  const isAr = locale === 'ar';
  const { selectedChildId, selectedChild, children, isLoading: childrenLoading } = useParentContext();
  const { data, isLoading, isError, refetch } = useParentRequests();
  const mutations = useParentRequestMutations();
  const [kind, setKind] = useState<'absence' | 'earlyLeave'>('absence');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [time, setTime] = useState('13:00');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [message, setMessage] = useState('');

  const busy = mutations.createAbsence.isPending || mutations.createEarlyLeave.isPending;
  const submit = async () => {
    if (!selectedChildId || !fromDate || !reason.trim() || (kind === 'earlyLeave' && !time)) {
      setMessage(t('form.required'));
      return;
    }
    setMessage('');
    try {
      if (kind === 'absence') {
        await mutations.createAbsence.mutateAsync({ studentId: selectedChildId, payload: { fromDate, toDate: toDate || undefined, reason, note: note || undefined } });
      } else {
        await mutations.createEarlyLeave.mutateAsync({ studentId: selectedChildId, payload: { date: fromDate, requestedLeaveTime: time, reason, pickupDetails: note || undefined } });
      }
      setReason(''); setNote(''); setFromDate(''); setToDate('');
      setMessage(t('form.success'));
    } catch {
      setMessage(t('form.failed'));
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-6" dir={isAr ? 'rtl' : 'ltr'}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div><p className="text-sm text-text-secondary">{t('parent.eyebrow')}</p><h1 className="text-2xl font-bold text-text-primary">{t('parent.title')}</h1><p className="mt-1 text-sm text-text-secondary">{t('parent.subtitle')}</p></div>
        <ChildSelector />
      </div>
      {childrenLoading ? <div className="rounded-xl border border-border-light p-6 text-sm">{t('loading')}</div> : children.length === 0 || !selectedChild ? <div className="rounded-xl border border-warning-200 bg-warning-50 p-6 text-sm text-warning-800">{t('parent.noChildren')}</div> : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
          <Card><CardHeader><CardTitle className="flex items-center gap-2"><FilePlus2 className="h-5 w-5 text-primary" />{t('parent.newRequest')}</CardTitle></CardHeader><CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-2"><Button variant={kind === 'absence' ? 'primary' : 'outline'} onClick={() => setKind('absence')}>{t('parent.absence')}</Button><Button variant={kind === 'earlyLeave' ? 'primary' : 'outline'} onClick={() => setKind('earlyLeave')}>{t('parent.earlyLeave')}</Button></div>
            <p className="rounded-lg bg-surface-tertiary px-3 py-2 text-sm">{t('parent.forStudent')}: <strong><StudentNameWithCode name={isAr ? selectedChild.studentNameAr || selectedChild.studentName : selectedChild.studentName} code={selectedChild.studentCode} /></strong></p>
            <label className="block text-sm font-medium">{kind === 'earlyLeave' ? t('fields.date') : t('fields.fromDate')}<DatePicker value={fromDate} onChange={setFromDate} /></label>
            {kind === 'absence' ? <label className="block text-sm font-medium">{t('fields.toDate')}<DatePicker value={toDate} onChange={setToDate} minDate={fromDate || undefined} /></label> : <label className="block text-sm font-medium">{t('fields.leaveTime')}<TimePicker value={time} onChange={setTime} /></label>}
            <label className="block text-sm font-medium">{t('fields.reason')}<textarea value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 min-h-24 w-full rounded-xl border border-border-light bg-surface-primary p-3 text-sm" maxLength={2000} /></label>
            <label className="block text-sm font-medium">{kind === 'earlyLeave' ? t('fields.pickupDetails') : t('fields.note')}<textarea value={note} onChange={(e) => setNote(e.target.value)} className="mt-1 min-h-20 w-full rounded-xl border border-border-light bg-surface-primary p-3 text-sm" maxLength={2000} /></label>
            {message && <p className="rounded-lg bg-surface-tertiary px-3 py-2 text-sm" role="status">{message}</p>}
            <Button className="w-full" isLoading={busy} onClick={submit}>{t('actions.submit')}</Button>
          </CardContent></Card>
          <Card><CardHeader><CardTitle>{t('parent.history')}</CardTitle></CardHeader><CardContent>
            {isLoading ? <p className="text-sm text-text-secondary">{t('loading')}</p> : isError ? <div className="space-y-3 text-sm"><p>{t('loadFailed')}</p><Button variant="outline" size="sm" onClick={() => refetch()}>{t('actions.retry')}</Button></div> : !data?.data.length ? <p className="text-sm text-text-secondary">{t('parent.empty')}</p> : <div className="space-y-3">{data.data.map((request) => <div key={request.id} className="rounded-xl border border-border-light p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="font-semibold">{request.kind === 'STUDENT_EARLY_LEAVE' ? t('parent.earlyLeave') : t('parent.absence')}</p><p className="text-sm text-text-secondary">{request.student ? <StudentNameWithCode name={isAr ? request.student.nameAr || request.student.fullName : request.student.fullName} code={request.student.studentCode} /> : ''} · {request.fromDate}{request.toDate !== request.fromDate ? ` → ${request.toDate}` : ''}</p></div><RequestStatusBadge status={request.status} label={t(`status.${request.status}`)} /></div><p className="mt-2 text-sm">{request.reason}</p>{request.requestedLeaveTime && <p className="mt-1 flex items-center gap-1 text-xs text-text-secondary"><Clock3 className="h-3.5 w-3.5" />{request.requestedLeaveTime}</p>}</div>)}</div>}
          </CardContent></Card>
        </div>
      )}
    </div>
  );
}
