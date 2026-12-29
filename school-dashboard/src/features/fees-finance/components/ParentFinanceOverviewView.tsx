'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import Alert from '@/components/ui/alert/Alert';
import { useChildrenFinanceOverview } from '@/lib/api/hooks/use-parents';
import { StudentNameWithCode } from '@/components/common/StudentNameWithCode';

type Props = {
  locale: string;
};

export function ParentFinanceOverviewView({ locale }: Props) {
  const t = useTranslations('financeSurfaces');
  const query = useChildrenFinanceOverview();

  if (query.isLoading) {
    return <Alert variant='info' title={t('states.loadingTitle')} message={t('states.loadingMessage')} />;
  }

  if (query.error) {
    return <Alert variant='error' title={t('states.errorTitle')} message={String((query.error as any)?.message || 'Failed to load')} />;
  }

  const rows = query.data?.children || [];

  return (
    <div className='space-y-6'>
      <Alert variant='info' title={t('readOnly.title')} message={t('readOnly.message')} />

      <section className='rounded-2xl border border-border-light bg-surface-primary p-5'>
        <h1 className='mb-2 text-2xl font-bold text-text-primary'>{t('parentOverview.title')}</h1>
        <p className='text-sm text-text-secondary'>{t('parentOverview.subtitle')}</p>
      </section>

      <section className='rounded-2xl border border-border-light bg-surface-primary p-5'>
        <div className='overflow-x-auto'>
          <table className='min-w-full text-sm'>
            <thead>
              <tr className='border-b border-border-light text-text-secondary'>
                <th className='px-3 py-2 text-start'>{t('parentOverview.student')}</th>
                <th className='px-3 py-2 text-start'>{t('summary.balanceAmount')}</th>
                <th className='px-3 py-2 text-start'>{t('summary.overdueInvoicesCount')}</th>
                <th className='px-3 py-2 text-start'>{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.studentId} className='border-b border-border-light'>
                  <td className='px-3 py-2'><StudentNameWithCode name={locale === 'ar' ? row.studentNameAr || row.studentName : row.studentName} code={row.studentCode} /></td>
                  <td className='px-3 py-2'>{row.balanceAmount}</td>
                  <td className='px-3 py-2'>{row.overdueCount}</td>
                  <td className='px-3 py-2'>
                    <Link className='text-primary hover:underline' href={`/${locale}/parent/children/${row.studentId}/finance`}>
                      {t('common.view')}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length ? <p className='mt-3 text-sm text-text-secondary'>{t('states.empty')}</p> : null}
      </section>
    </div>
  );
}
