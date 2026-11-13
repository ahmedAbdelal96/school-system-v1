export type BadgeVariant =
  | 'default'
  | 'secondary'
  | 'outline'
  | 'success'
  | 'warning'
  | 'destructive';

export type AppStatus =
  | 'active'
  | 'inactive'
  | 'pending'
  | 'archived'
  | 'maintenance'
  | 'completed'
  | 'draft'
  | 'cancelled'
  | 'confirmed'
  | 'planned';

/**
 * Unified semantic mapping for product status badges.
 * Keep all status-to-visual decisions centralized.
 */
export function getStatusBadgeVariant(status: AppStatus): BadgeVariant {
  switch (status) {
    case 'active':
    case 'completed':
    case 'confirmed':
      return 'success';
    case 'pending':
    case 'maintenance':
    case 'planned':
      return 'warning';
    case 'inactive':
    case 'archived':
    case 'cancelled':
      return 'secondary';
    case 'draft':
      return 'outline';
    default:
      return 'default';
  }
}

/**
 * Normalize enum-like values from API/domain models into a unified AppStatus.
 */
export function toAppStatus(status?: string | null): AppStatus {
  const normalized = String(status || '').trim().toLowerCase();

  switch (normalized) {
    case 'active':
      return 'active';
    case 'inactive':
      return 'inactive';
    case 'pending':
      return 'pending';
    case 'archived':
      return 'archived';
    case 'maintenance':
      return 'maintenance';
    case 'completed':
      return 'completed';
    case 'draft':
      return 'draft';
    case 'cancelled':
      return 'cancelled';
    case 'confirmed':
      return 'confirmed';
    case 'planned':
      return 'planned';
    default:
      return 'pending';
  }
}
