import { getTranslations } from 'next-intl/server';
import { WalletTopUpStatusView } from '@/features/wallet-funding';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'walletFunding' });
  return { title: t('paymentStatus.title') };
}

export default async function ParentWalletTopUpStatusPage({
  params,
}: {
  params: Promise<{ locale: string; intentId: string }>;
}) {
  const { intentId } = await params;
  return <WalletTopUpStatusView intentId={intentId} />;
}

