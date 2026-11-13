import { NfcTagDetailsView } from '@/features/nfc/components';

interface PageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function Page({ params }: PageProps) {
  const { id } = await params;
  return <NfcTagDetailsView tagId={id} />;
}
