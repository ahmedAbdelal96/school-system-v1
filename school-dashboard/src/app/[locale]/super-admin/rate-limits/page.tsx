import RateLimitsDashboard from '@/features/rate-limits/components/RateLimitsDashboard';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function RateLimitsPage({ params }: PageProps) {
  const { locale } = await params;
  return <RateLimitsDashboard locale={locale} />;
}
