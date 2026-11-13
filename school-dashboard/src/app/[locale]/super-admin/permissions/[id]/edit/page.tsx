'use client';

import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { usePermission } from '@/lib/api/hooks/use-permissions';
import { PermissionForm } from '@/features/permissions/components/PermissionForm/PermissionForm';

export default function EditPermissionPage() {
  const params = useParams();
  const id = params.id as string;
  const locale = params.locale as string;
  const t = useTranslations('permissions');

  const { data: permission, isLoading } = usePermission(id);

  if (isLoading) {
    return <div className="p-8 text-center text-muted-foreground">{t('common.loading')}</div>;
  }

  if (!permission) {
    return <div className="p-8 text-center text-muted-foreground">{t('messages.notFound')}</div>;
  }

  return <PermissionForm initialData={permission} locale={locale} />;
}
