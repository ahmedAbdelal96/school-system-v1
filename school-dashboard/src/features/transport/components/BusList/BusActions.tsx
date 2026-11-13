'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Edit, Trash2 } from 'lucide-react';
import { BusEntity } from '@/types/transport';
import { useDeleteBus } from '@/lib/api/hooks/use-transport';
import { DataTableActionButton } from '@/components/ui/data-table/DataTableActionButton';

interface BusActionsProps {
  bus: BusEntity;
  locale: string;
}

export function BusActions({ bus, locale }: BusActionsProps) {
  const t = useTranslations('transport');
  const common = useTranslations('common');
  const router = useRouter();
  const deleteBusMutation = useDeleteBus();

  const handleDelete = async () => {
    if (!window.confirm(common('messages.confirmDelete'))) {
        return;
    }
    
    try {
      await deleteBusMutation.mutateAsync(bus.id);
    } catch (error) {
      console.error('Failed to delete bus:', error);
    }
  };

  return (
    <div className="flex items-center justify-center gap-2">
      <DataTableActionButton
        label={t('buses.edit')}
        icon={<Edit className="h-4 w-4" />}
        onClick={() => router.push(`/${locale}/admin/transport/buses/${bus.id}/edit`)}
      />
      <DataTableActionButton
        label={common('actions.delete')}
        tone="danger"
        icon={<Trash2 className="h-4 w-4" />}
        onClick={handleDelete}
        disabled={deleteBusMutation.isPending}
      />
    </div>
  );
}
