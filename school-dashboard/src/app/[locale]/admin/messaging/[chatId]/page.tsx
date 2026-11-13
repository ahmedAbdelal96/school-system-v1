import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import ChatRoom from '@/features/messaging/components/ChatRoom';

interface PageProps {
  params: Promise<{ locale: string; chatId: string }>;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('messaging');
  return {
    title: t('chat.pageTitle'),
    description: t('chat.pageDescription'),
  };
}

export default async function MessagingChatPage({ params }: PageProps) {
  const { locale, chatId } = await params;
  return <ChatRoom chatId={chatId} locale={locale} basePath="/admin" />;
}
