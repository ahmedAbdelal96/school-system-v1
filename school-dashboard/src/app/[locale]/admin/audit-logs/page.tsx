import AuditLogList from '@/features/audit-logs/components/AuditLogList/AuditLogList';

interface PageProps {
  params: Promise<{ locale: string }>;
}

/** School-level audit trail for the school admin/auditor (own school only). */
export default async function AdminAuditLogsPage({ params }: PageProps) {
  const { locale } = await params;
  return <AuditLogList locale={locale} />;
}
