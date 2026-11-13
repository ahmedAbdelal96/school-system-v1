import type { OperationalRequestStatus } from '../types/operational-requests';

const styles: Record<OperationalRequestStatus, string> = {
  PENDING: 'bg-warning-50 text-warning-700 border-warning-200',
  APPROVED: 'bg-success-50 text-success-700 border-success-200',
  REJECTED: 'bg-error-50 text-error-700 border-error-200',
  CANCELLED: 'bg-surface-tertiary text-text-secondary border-border-light',
};

export function RequestStatusBadge({ status, label }: { status: OperationalRequestStatus; label: string }) {
  return <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${styles[status]}`}>{label}</span>;
}
