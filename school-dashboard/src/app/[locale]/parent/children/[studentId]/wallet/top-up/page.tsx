import { getTranslations } from 'next-intl/server';
import { ParentWalletTopUpView } from '@/features/wallet-funding';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'walletFunding' });
  return { title: t('topUp.title') };
}

export default async function ParentChildWalletTopUpPage({
  params,
}: {
  params: Promise<{ locale: string; studentId: string }>;
}) {
  const { studentId } = await params;
  return <ParentWalletTopUpView studentId={studentId} />;
}

