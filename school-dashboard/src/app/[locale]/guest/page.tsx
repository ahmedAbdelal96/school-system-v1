import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';

type Props = { params: Promise<{ locale: string }> };

/** Guest home: honest empty state — no school data for guest accounts. */
export default async function GuestHomePage({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'platformOps.guestHome' });
  return (
    <div className="p-6">
      <div className="mx-auto max-w-2xl rounded-2xl border border-border-light bg-surface-primary p-6 shadow-theme-sm">
        <h1 className="mb-2 text-2xl font-extrabold text-text-primary">{t('title')}</h1>
        <p className="mb-3 text-sm font-medium text-text-primary">{t('subtitle')}</p>
        <p className="mb-6 text-sm leading-7 text-text-muted">{t('body')}</p>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/notifications"
            className="inline-flex min-h-11 items-center rounded-xl border border-border-light px-4 text-sm font-medium text-primary hover:bg-surface-tertiary"
          >
            {t('notifications')}
          </Link>
          <Link
            href="/profile"
            className="inline-flex min-h-11 items-center rounded-xl border border-border-light px-4 text-sm font-medium text-primary hover:bg-surface-tertiary"
          >
            {t('profile')}
          </Link>
        </div>
      </div>
    </div>
  );
}
