import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import ParentList from '@/features/parents/components/ParentList';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('parents');
  return {
    title: t('adminWorkspace.page.title'),
    description: t('adminWorkspace.page.description'),
  };
}

export default function ParentsAdminPage() {
  return <ParentList />;
}
