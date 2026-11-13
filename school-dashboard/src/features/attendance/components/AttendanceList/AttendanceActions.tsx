'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Eye, Trash2 } from 'lucide-react';
import { AttendanceEntity } from '@/types/attendance';
import { useDeleteAttendance } from '@/lib/api/hooks/use-attendance';
import { DataTableActionButton } from '@/components/ui/data-table/DataTableActionButton';

interface AttendanceActionsProps {
  record: AttendanceEntity;
  locale: string;
}

export function AttendanceActions({ record, locale }: AttendanceActionsProps) {
  const t = useTranslations('attendance');
  const router = useRouter();
  const deleteMutation = useDeleteAttendance();

  const handleDelete = async () => {
    if (!window.confirm(t('messages.confirmDelete'))) return;
    try {
      await deleteMutation.mutateAsync(record.id);
    } catch {
      // error toast handled in hook
    }
  };

  return (
    <div className="flex items-center justify-center gap-2">
      <DataTableActionButton
        label={t('actions.viewDetails')}
        icon={<Eye className="h-4 w-4" />}
        onClick={() => router.push(`/${locale}/admin/attendance/${record.id}`)}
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
