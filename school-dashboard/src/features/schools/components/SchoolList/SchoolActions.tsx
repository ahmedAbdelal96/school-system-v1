'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Edit, Trash2, Eye, RotateCcw } from 'lucide-react';
import { SchoolEntity } from '@/types/schools';
import { useDeleteSchool, useRestoreSchool } from '@/lib/api/hooks/use-schools';
import { DataTableActionButton } from '@/components/ui/data-table/DataTableActionButton';

interface SchoolActionsProps {
  school: SchoolEntity;
  locale: string;
}

export function SchoolActions({ school, locale }: SchoolActionsProps) {
  const t = useTranslations('schools');
  const router = useRouter();
  const deleteMutation = useDeleteSchool();
  const restoreMutation = useRestoreSchool();

  const isDeleted = school.status === 'Deleted' || school.isDeleted;

  const handleDelete = async () => {
    if (!window.confirm(t('common.confirmDelete'))) return;
    try {
      await deleteMutation.mutateAsync(school.id);
    } catch {}
  };

  const handleRestore = async () => {
    try {
      await restoreMutation.mutateAsync(school.id);
    } catch {}
  };

  return (
    <div className="flex items-center justify-center gap-2">
      <DataTableActionButton
        label={t('actions.viewDetails')}
        icon={<Eye className="h-4 w-4" />}
        onClick={() => router.push(`/${locale}/super-admin/schools/${school.id}`)}
      />
      {!isDeleted && (
        <DataTableActionButton
          label={t('common.edit')}
          icon={<Edit className="h-4 w-4" />}
          onClick={() => router.push(`/${locale}/super-admin/schools/${school.id}/edit`)}
        />
      )}
      {isDeleted ? (
        <DataTableActionButton
          label={restoreMutation.isPending ? t('common.restoring') : t('actions.restore')}
          icon={<RotateCcw className="h-4 w-4" />}
          onClick={handleRestore}
          disabled={restoreMutation.isPending}
        />
      ) : (
        <DataTableActionButton
          label={deleteMutation.isPending ? t('common.deleting') : t('common.delete')}
          tone="danger"
          icon={<Trash2 className="h-4 w-4" />}
          onClick={handleDelete}
          disabled={deleteMutation.isPending}
        />
      )}
    </div>
  );
}
