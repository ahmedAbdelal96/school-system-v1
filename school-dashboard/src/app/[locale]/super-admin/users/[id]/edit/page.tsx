'use client';

import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useUser } from '@/lib/api/hooks/use-users';
import { UserForm } from '@/features/users/components/UserForm/UserForm';

export default function EditUserPage() {
  const params = useParams();
  const id = params.id as string;
  const locale = params.locale as string;
  const t = useTranslations('users');

  const { data: user, isLoading } = useUser(id);

  if (isLoading) {
    return <div className="p-8 text-center text-muted-foreground">{t('common.loading')}</div>;
  }

  if (!user) {
    return <div className="p-8 text-center text-muted-foreground">{t('messages.notFound')}</div>;
  }

  return <UserForm initialData={user} locale={locale} />;
}
