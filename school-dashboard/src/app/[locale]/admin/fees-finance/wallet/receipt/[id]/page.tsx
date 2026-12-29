import { WalletCashReceiptView } from '@/features/wallet-funding/components/WalletCashReceiptView';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <WalletCashReceiptView id={id} />;
}
