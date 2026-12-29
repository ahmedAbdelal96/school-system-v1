'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useLocale } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import httpClient from '@/lib/api/http-client';
import Button from '@/components/ui/button/Button';

type TripDetail = { trip: { id: string; routeId: string; endedAt: string | null }; students: { studentId: string; studentCode: string; fullName: string; nameAr: string | null; boarded: boolean; exited: boolean }[] };

export default function DriverTripPage() {
  const { id } = useParams<{ id: string }>();
  const locale = useLocale();
  const isAr = locale === 'ar';
  const queryClient = useQueryClient();
  const requestIds = useRef<Record<string, string>>({});
  const [confirmEnd, setConfirmEnd] = useState(false);
  const queryKey = ['driver-trip', id];
  const query = useQuery({ queryKey, queryFn: async () => (await httpClient.get<TripDetail>(`/transport/driver/trips/${encodeURIComponent(id)}`)).data });
  const event = useMutation({
    mutationFn: async ({ studentId, action }: { studentId: string; action: 'BOARDED' | 'EXITED' }) => {
      const key = `${studentId}:${action}`;
      const requestId = requestIds.current[key] ||= crypto.randomUUID();
      await httpClient.post(`/transport/driver/trips/${encodeURIComponent(id)}/events`, { studentId, action, requestId });
      delete requestIds.current[key];
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
  const end = useMutation({ mutationFn: () => httpClient.post(`/transport/driver/trips/${encodeURIComponent(id)}/end`), onSettled: () => queryClient.invalidateQueries({ queryKey }) });
  if (query.isLoading) return <p role="status" className="p-6">{isAr ? 'جارٍ تحميل الرحلة…' : 'Loading trip…'}</p>;
  if (query.isError || !query.data) return <div role="alert" className="space-y-3 p-6"><p>{isAr ? 'تعذّر تحميل الرحلة. تأكد من اتصالك وحاول مرة أخرى.' : 'Could not load the trip. Check your connection and try again.'}</p><Button variant="outline" onClick={() => void query.refetch()}>{isAr ? 'حاول مرة أخرى' : 'Try again'}</Button></div>;
  const { trip, students } = query.data;
  return <main className="mx-auto max-w-3xl space-y-4 p-4"><Link className="inline-flex min-h-11 items-center text-primary" href={`/${locale}/driver/routes/${trip.routeId}`}>{isAr ? 'العودة للخط' : 'Back to route'}</Link><h1 className="text-2xl font-bold">{isAr ? 'رحلة الحافلة' : 'Bus trip'}</h1><p className="text-sm text-text-secondary">{trip.endedAt ? (isAr ? 'الرحلة منتهية' : 'Trip completed') : (isAr ? 'الرحلة جارية' : 'Trip in progress')}</p>{(event.isError || end.isError) && <p role="alert" className="rounded-xl border border-border-light bg-surface-primary p-4 text-sm">{isAr ? 'تعذّر تأكيد الإجراء. راجع حالة الطالب وحاول مجددًا. لا يمكن إنهاء الرحلة وفي الحافلة طلاب.' : 'Could not confirm the action. Check the student status and try again. A trip cannot end while students are on board.'}</p>}{students.length === 0 ? <p>{isAr ? 'لا يوجد طلاب في هذه الرحلة.' : 'There are no students on this trip.'}</p> : <ul className="space-y-3">{students.map(student => <li key={student.studentId} className="rounded-xl border border-border-light bg-surface-primary p-4"><p className="font-semibold">{isAr ? student.nameAr || student.fullName : student.fullName}</p><p className="mt-1 text-sm text-text-secondary">{isAr ? 'كود الطالب' : 'Student code'}: <bdi>{student.studentCode}</bdi></p><p className="mt-2 text-sm text-text-secondary">{student.exited ? (isAr ? 'نزل من الحافلة' : 'Exited the bus') : student.boarded ? (isAr ? 'على متن الحافلة' : 'On board') : (isAr ? 'لم يركب بعد' : 'Not boarded')}</p>{!trip.endedAt && !student.exited && <Button className="mt-3" disabled={event.isPending || end.isPending} onClick={() => event.mutate({ studentId: student.studentId, action: student.boarded ? 'EXITED' : 'BOARDED' })}>{student.boarded ? (isAr ? 'تسجيل النزول' : 'Record exit') : (isAr ? 'تسجيل الركوب' : 'Record boarding')}</Button>}</li>)}</ul>}{!trip.endedAt && <div className="space-y-2">{confirmEnd ? <><p>{isAr ? 'هل تريد إنهاء الرحلة؟' : 'End this trip?'}</p><div className="flex gap-2"><Button disabled={end.isPending || event.isPending} onClick={() => end.mutate()}>{isAr ? 'تأكيد إنهاء الرحلة' : 'Confirm end trip'}</Button><Button variant="outline" onClick={() => setConfirmEnd(false)}>{isAr ? 'إلغاء' : 'Cancel'}</Button></div></> : <Button variant="outline" onClick={() => setConfirmEnd(true)}>{isAr ? 'إنهاء الرحلة' : 'End trip'}</Button>}</div>}</main>;
}
