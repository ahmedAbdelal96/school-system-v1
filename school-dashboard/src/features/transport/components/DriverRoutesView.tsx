'use client';

import Link from 'next/link';
import { useLocale } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import httpClient from '@/lib/api/http-client';
import Button from '@/components/ui/button/Button';

type DriverRoute = { id: string; name: string; nameAr: string | null; buses: { busNumber: string } | null };
type Roster = { route: DriverRoute; students: { id: string; studentCode: string; fullName: string; nameAr: string | null }[] };

export function DriverRoutesView({ routeId }: { routeId?: string }) {
  const locale = useLocale();
  const isAr = locale === 'ar';
  const query = useQuery({
    queryKey: ['driver-routes', routeId ?? 'list'],
    queryFn: async () => (await httpClient.get<DriverRoute[] | Roster>(routeId ? `/transport/driver/routes/${encodeURIComponent(routeId)}` : '/transport/driver/routes')).data,
  });
  if (query.isLoading) return <div className="p-6 text-text-secondary" role="status">{isAr ? 'جارٍ تحميل الخطوط…' : 'Loading routes…'}</div>;
  if (query.isError || !query.data) return <div role="alert" className="space-y-3 p-6"><p>{isAr ? 'تعذّر تحميل الخط. تأكد من اتصالك وحاول مرة أخرى.' : 'Could not load the route. Check your connection and try again.'}</p><Button variant="outline" onClick={() => void query.refetch()}>{isAr ? 'حاول مرة أخرى' : 'Try again'}</Button></div>;
  if (Array.isArray(query.data)) return <main className="mx-auto max-w-3xl space-y-4 p-4"><h1 className="text-2xl font-bold">{isAr ? 'خطوط الحافلات المخصصة لي' : 'My assigned bus routes'}</h1>{query.data.length === 0 ? <p>{isAr ? 'لا توجد خطوط مخصصة لك حاليًا. تواصل مع مسؤول النقل.' : 'No routes are assigned to you. Contact your transport administrator.'}</p> : query.data.map(route => <Link key={route.id} href={`/${locale}/driver/routes/${route.id}`} className="block rounded-xl border border-border-light bg-surface-primary p-5"><span className="font-semibold">{isAr ? route.nameAr || route.name : route.name}</span><span className="ms-3 text-sm text-text-secondary"><bdi>{route.buses?.busNumber}</bdi></span></Link>)}</main>;
  const { route, students } = query.data;
  return <main className="mx-auto max-w-3xl space-y-4 p-4"><Link className="inline-flex min-h-11 items-center text-primary" href={`/${locale}/driver`}>{isAr ? 'العودة للخطوط' : 'Back to routes'}</Link><h1 className="text-2xl font-bold">{isAr ? route.nameAr || route.name : route.name}</h1><p className="text-sm text-text-secondary">{isAr ? 'قائمة الطلاب المسجلين على الخط' : 'Students assigned to this route'}</p>{students.length === 0 ? <p>{isAr ? 'لا يوجد طلاب مسجلون على هذا الخط.' : 'No students are assigned to this route.'}</p> : <ul className="space-y-2">{students.map(student => <li key={student.id} className="rounded-xl border border-border-light bg-surface-primary p-4"><p className="font-semibold">{isAr ? student.nameAr || student.fullName : student.fullName}</p><p className="text-sm text-text-secondary">{isAr ? 'كود الطالب' : 'Student code'}: <bdi>{student.studentCode}</bdi></p></li>)}</ul>}<p className="text-sm text-text-secondary">{isAr ? 'تسجيل الرحلات والركوب غير متاح حاليًا.' : 'Trip and boarding recording is currently unavailable.'}</p></main>;
}
