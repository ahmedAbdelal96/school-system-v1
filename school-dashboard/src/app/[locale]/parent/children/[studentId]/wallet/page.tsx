import { getTranslations } from 'next-intl/server';
import { ParentWalletOverviewView } from '@/features/wallet-funding';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'walletFunding' });
  return { title: t('overview.title') };
}

export default async function ParentChildWalletPage({
  params,
}: {
  params: Promise<{ locale: string; studentId: string }>;
}) {
  const { studentId } = await params;
  return <ParentWalletOverviewView studentId={studentId} />;
}

