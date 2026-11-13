import SecurityDashboard from '@/features/security/components/SecurityDashboard';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function SecurityPage({ params }: PageProps) {
  const { locale } = await params;
  return <SecurityDashboard locale={locale} />;
}
