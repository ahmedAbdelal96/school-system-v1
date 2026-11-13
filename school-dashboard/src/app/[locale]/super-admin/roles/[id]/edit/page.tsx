'use client';

import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useRole } from '@/lib/api/hooks/use-roles';
import { RoleForm } from '@/features/roles/components/RoleForm/RoleForm';

export default function EditRolePage() {
  const params = useParams();
  const id = params.id as string;
  const locale = params.locale as string;
  const t = useTranslations('roles');

  const { data: role, isLoading } = useRole(id);

  if (isLoading) {
    return <div className="p-8 text-center text-muted-foreground">{t('common.loading')}</div>;
  }

  if (!role) {
    return <div className="p-8 text-center text-muted-foreground">{t('messages.notFound')}</div>;
  }

  return <RoleForm initialData={role} locale={locale} />;
}
