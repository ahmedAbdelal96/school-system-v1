import UploadsStoragePage from '@/features/uploads-storage/components/UploadsStoragePage';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function AdminUploadsStoragePage({ params }: PageProps) {
  const { locale } = await params;
  return <UploadsStoragePage locale={locale} />;
}
