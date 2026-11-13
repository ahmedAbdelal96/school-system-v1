'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Edit, Trash2 } from 'lucide-react';
import { RoleEntity } from '@/types/roles';
import { useDeleteRole } from '@/lib/api/hooks/use-roles';
import { DataTableActionButton } from '@/components/ui/data-table/DataTableActionButton';

interface RoleActionsProps {
  role: RoleEntity;
  locale: string;
}

export function RoleActions({ role, locale }: RoleActionsProps) {
  const t = useTranslations('roles');
  const router = useRouter();
  const deleteMutation = useDeleteRole();

  const handleDelete = async () => {
    if (role.isSystem) {
      alert(t('messages.cannotDeleteSystem'));
      return;
    }
    if (!window.confirm(t('common.confirmDelete'))) return;
    try {
      await deleteMutation.mutateAsync(role.id);
    } catch {}
  };

  return (
    <div className="flex items-center justify-center gap-2">
      <DataTableActionButton
        label={t('common.edit')}
        icon={<Edit className="h-4 w-4" />}
        onClick={() => router.push(`/${locale}/super-admin/roles/${role.id}/edit`)}
        disabled={role.isDeleted}
      />
      <DataTableActionButton
        label={deleteMutation.isPending ? t('common.deleting') : t('common.delete')}
        tone="danger"
        icon={<Trash2 className="h-4 w-4" />}
        onClick={handleDelete}
        disabled={deleteMutation.isPending || role.isSystem || role.isDeleted}
      />
    </div>
  );
}
