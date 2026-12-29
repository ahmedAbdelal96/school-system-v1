'use client';

import { useLocale } from 'next-intl';
import { AlertTriangle } from 'lucide-react';
import Button from '@/components/ui/button/Button';

export default function DriverTripPage() {
  const isAr = useLocale() === 'ar';
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-lg items-center p-4">
      <section role="alert" className="w-full rounded-2xl border border-border-light bg-surface-primary p-6 text-center shadow-sm">
        <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-domain-alerts-soft text-domain-alerts">
          <AlertTriangle aria-hidden="true" className="h-6 w-6" />
        </span>
        <h1 className="text-xl font-bold text-text-primary">{isAr ? 'بيانات الرحلة غير متاحة حاليًا' : 'Trip information is unavailable'}</h1>
        <p className="mt-3 text-sm leading-7 text-text-secondary">{isAr ? 'تعذّر عرض قائمة الطلاب أو تسجيل الركوب والنزول حاليًا. تواصل مع مسؤول النقل في المدرسة.' : 'The student list and boarding records are currently unavailable. Contact your school transport administrator.'}</p>
        <Button variant="outline" className="mt-6" onClick={() => window.location.reload()}>{isAr ? 'حاول مرة أخرى' : 'Try again'}</Button>
      </section>
    </main>
  );
}
