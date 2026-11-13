'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Edit, Trash2, Eye } from 'lucide-react';
import { ActivityEntity } from '@/types/activities';
import { useDeleteActivity } from '@/lib/api/hooks/use-activities';
import { DataTableActionButton } from '@/components/ui/data-table/DataTableActionButton';

interface ActivityActionsProps {
  activity: ActivityEntity;
  locale: string;
}

export function ActivityActions({ activity, locale }: ActivityActionsProps) {
  const t = useTranslations('activities');
  const router = useRouter();
  const deleteActivityMutation = useDeleteActivity();

  const handleDelete = async () => {
    if (!window.confirm(t('common.confirmDelete') || 'Are you sure you want to delete this item?')) {
        return;
    }
    
    try {
      await deleteActivityMutation.mutateAsync(activity.id);
    } catch (error) {
      console.error('Failed to delete activity:', error);
    }
  };

  return (
    <div className="flex items-center justify-center gap-2">
      <DataTableActionButton
        label={t('actions.viewDetails')}
        icon={<Eye className="h-4 w-4" />}
        onClick={() => router.push(`/${locale}/admin/activities/${activity.id}`)}
      />
      <DataTableActionButton
        label={t('common.edit')}
        icon={<Edit className="h-4 w-4" />}
        onClick={() => router.push(`/${locale}/admin/activities/${activity.id}/edit`)}
      />
      <DataTableActionButton
        label={deleteActivityMutation.isPending ? t('common.deleting') : t('common.delete')}
        tone="danger"
        icon={<Trash2 className="h-4 w-4" />}
        onClick={handleDelete}
        disabled={deleteActivityMutation.isPending}
      />
    </div>
  );
}
