import { getTranslations } from 'next-intl/server';
import { WalletTopUpHistoryView } from '@/features/wallet-funding';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'walletFunding' });
  return { title: t('history.title') };
}

export default function ParentWalletTopUpHistoryPage() {
  return <WalletTopUpHistoryView />;
}

