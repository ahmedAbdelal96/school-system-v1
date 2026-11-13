import type { ColumnDef } from '@/components/ui/data-table/types';
import { AnnouncementEntity, AnnouncementType, AnnouncementStatus, PriorityLevel } from '@/types/announcements';
import { useTranslations } from 'next-intl';
import Badge from '@/components/ui/badge/Badge';
import { format } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';
import { Eye, Edit, Trash, Archive, Pin, RotateCcw } from 'lucide-react';
import { DataTableActionButton } from '@/components/ui/data-table/DataTableActionButton';
import { getStatusBadgeVariant, toAppStatus } from '@/shared/ui/status-badge';

export const useAnnouncementColumns = (
  locale: string,
  onAction: (action: string, announcement: AnnouncementEntity) => void
): ColumnDef<AnnouncementEntity>[] => {
  const t = useTranslations('announcements');
  const validTypes = new Set(Object.values(AnnouncementType));
  const validStatuses = new Set(Object.values(AnnouncementStatus));
  const validPriorities = new Set(Object.values(PriorityLevel));

  const resolveType = (value?: string) =>
    value && validTypes.has(value as AnnouncementType) ? (value as AnnouncementType) : AnnouncementType.General;

  const resolveStatus = (value?: string) =>
    value && validStatuses.has(value as AnnouncementStatus) ? (value as AnnouncementStatus) : AnnouncementStatus.Draft;

  const resolvePriority = (value?: string) =>
    value && validPriorities.has(value as PriorityLevel) ? (value as PriorityLevel) : PriorityLevel.Medium;

  return [
    {
      accessorKey: 'title',
      header: t('fields.title'),
      cell: ({ row }) => {
        const title = locale === 'ar' ? (row.original.titleAr || row.original.title) : row.original.title;
        return (
            <div className="flex flex-col">
                <span className="font-medium text-text-primary">{title}</span>
                {row.original.isPinned && (
                    <Badge variant="secondary" size="sm" className="w-fit mt-1">
                        {t('actions.pin')}
                    </Badge>
                )}
            </div>
        );
      },
    },
    {
      accessorKey: 'type',
      header: t('fields.type'),
      cell: ({ row }) => {
        const type = resolveType(row.original.type);
        return <Badge variant="outline">{t(`enums.type.${type}`)}</Badge>;
      },
    },
    {
      accessorKey: 'priority',
      header: t('fields.priority'),
      cell: ({ row }) => {
        const priority = resolvePriority(row.original.priority);
        const priorityVariant: Record<PriorityLevel, 'outline' | 'warning' | 'destructive' | 'secondary'> = {
          [PriorityLevel.Low]: 'secondary',
          [PriorityLevel.Medium]: 'outline',
          [PriorityLevel.High]: 'warning',
          [PriorityLevel.Urgent]: 'destructive',
        };
        return (
          <Badge variant={priorityVariant[priority]}>
            {t(`enums.priority.${priority}`)}
          </Badge>
        );
      },
    },
    {
      accessorKey: 'status',
      header: t('fields.status'),
      cell: ({ row }) => {
        const status = resolveStatus(row.original.status);
        return (
          <Badge variant={getStatusBadgeVariant(toAppStatus(status))}>
            {t(`enums.status.${status}`)}
          </Badge>
        );
      },
    },
    {
      accessorKey: 'publishAt',
      header: t('fields.publishAt'),
      cell: ({ row }) => {
        if (!row.original.publishAt) return '-';
        return format(new Date(row.original.publishAt), 'PPP', { locale: locale === 'ar' ? ar : enUS });
      },
    },
    {
        accessorKey: 'views',
        header: t('fields.views', { defaultMessage: 'Views' }), // Fallback if key missing
        cell: ({ row }) => row.original.viewCount || 0,
    },
    {
      id: 'actions',
      header: t('actions.actions'),
      align: 'center',
      headerClassName: 'text-center',
      cell: ({ row }) => (
        <div className="flex items-center justify-center gap-2">
          <DataTableActionButton
            label={t('actions.view')}
            icon={<Eye className="h-4 w-4" />}
            onClick={() => onAction('view', row.original)}
          />
          <DataTableActionButton
            label={t('actions.edit')}
            icon={<Edit className="h-4 w-4" />}
            onClick={() => onAction('edit', row.original)}
          />
          <DataTableActionButton
            label={row.original.isPinned ? t('actions.unpin') : t('actions.pin')}
            tone="warning"
            icon={<Pin className="h-4 w-4" />}
            onClick={() => onAction('pin', row.original)}
          />
          {row.original.status === AnnouncementStatus.Archived ? (
            <DataTableActionButton
              label={t('actions.restore')}
              tone="success"
              icon={<RotateCcw className="h-4 w-4" />}
              onClick={() => onAction('restore', row.original)}
            />
          ) : (
            <DataTableActionButton
              label={t('actions.archive')}
              icon={<Archive className="h-4 w-4" />}
              onClick={() => onAction('archive', row.original)}
            />
          )}
          <DataTableActionButton
            label={t('actions.delete')}
            tone="danger"
            icon={<Trash className="h-4 w-4" />}
            onClick={() => onAction('delete', row.original)}
          />
        </div>
      ),
    },
  ];
};
