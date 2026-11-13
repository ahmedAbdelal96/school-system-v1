'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Edit, Trash2 } from 'lucide-react';
import { PermissionEntity } from '@/types/permissions';
import { useDeletePermission } from '@/lib/api/hooks/use-permissions';
import { DataTableActionButton } from '@/components/ui/data-table/DataTableActionButton';

interface PermissionActionsProps {
  permission: PermissionEntity;
  locale: string;
}

export function PermissionActions({ permission, locale }: PermissionActionsProps) {
  const t = useTranslations('permissions');
  const router = useRouter();
  const deleteMutation = useDeletePermission();

  const handleDelete = async () => {
    if (!window.confirm(t('common.confirmDelete'))) return;
    try {
      await deleteMutation.mutateAsync(permission.id);
    } catch {}
  };

  return (
    <div className="flex items-center justify-center gap-2">
      <DataTableActionButton
        label={t('common.edit')}
        icon={<Edit className="h-4 w-4" />}
        onClick={() => router.push(`/${locale}/super-admin/permissions/${permission.id}/edit`)}
      />
      <DataTableActionButton
        label={deleteMutation.isPending ? t('common.deleting') : t('common.delete')}
        tone="danger"
        icon={<Trash2 className="h-4 w-4" />}
        onClick={handleDelete}
        disabled={deleteMutation.isPending}
      />
    </div>
  );
}
