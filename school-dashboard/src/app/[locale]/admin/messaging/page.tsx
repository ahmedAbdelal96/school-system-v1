import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import MessagingList from '@/features/messaging/components/MessagingList';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('messaging');
  return {
    title: t('page.title'),
    description: t('page.description'),
  };
}

export default function MessagingPage() {
  return <MessagingList basePath="/admin" />;
}
