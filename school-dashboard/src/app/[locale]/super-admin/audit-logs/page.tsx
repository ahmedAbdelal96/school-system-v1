import AuditLogList from '@/features/audit-logs/components/AuditLogList/AuditLogList';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function AuditLogsPage({ params }: PageProps) {
  const { locale } = await params;
  return <AuditLogList locale={locale} />;
}
