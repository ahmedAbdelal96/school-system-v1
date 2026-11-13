'use client';

import { PageBreadCrumb } from '@/components/common/PageBreadCrumb';
import { NfcTagForm } from '@/features/nfc/components';
import { useTranslations } from 'next-intl';

export default function Page() {
  const t = useTranslations('nfc');

  return (
    <div className="space-y-6">
      <PageBreadCrumb
        pageTitle={t('tags.newTitle')}
        items={[
          { label: t('breadcrumb.admin'), href: '/admin/dashboard' },
          { label: t('breadcrumb.tags'), href: '/admin/nfc/tags' },
          { label: t('tags.newTitle') },
        ]}
      />

      <div>
        <h1 className="text-2xl font-bold text-text-primary">{t('tags.newTitle')}</h1>
        <p className="mt-1 text-sm text-text-secondary">{t('page.description')}</p>
      </div>

      <NfcTagForm mode="create" />
    </div>
  );
}
