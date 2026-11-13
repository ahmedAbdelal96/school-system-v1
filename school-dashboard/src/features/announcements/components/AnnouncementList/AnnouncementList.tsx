'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter, useParams } from 'next/navigation';
import { DataTable } from '@/components/ui/data-table/DataTable';
import { useAnnouncementList, useAnnouncementMutations } from '@/lib/api/hooks/use-announcements';
import { useAnnouncementColumns } from './AnnouncementColumns';
import { AnnouncementType, AnnouncementStatus, AnnouncementEntity } from '@/types/announcements';
import Button from '@/components/ui/button/Button';
import { Plus } from 'lucide-react';
import { ConfirmModal } from '@/components/common/ConfirmModal';
import { Input } from '@/components/ui/input';
import NativeSelect from '@/components/ui/native-select';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import { useModuleCounters } from '@/lib/api/hooks/use-counters';
import { getCounterValue } from '@/lib/kpi-utils';

export const AnnouncementList = () => {
    const t = useTranslations('announcements');
    const tCommon = useTranslations('common');
    const router = useRouter();
    const params = useParams();
    const locale = params.locale as string;

    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [search, setSearch] = useState('');
    const [typeFilter, setTypeFilter] = useState<string>('all');
    const [statusFilter, setStatusFilter] = useState<string>('all');
    
    // Action state
    const [deleteId, setDeleteId] = useState<string | null>(null);

    const { data, isLoading } = useAnnouncementList({
        page,
        limit,
        search,
        announcementType: typeFilter !== 'all' ? (typeFilter as AnnouncementType) : undefined,
        announcementStatus: statusFilter !== 'all' ? (statusFilter as AnnouncementStatus) : undefined,
    });

    const { deleteAnnouncement, updateAnnouncement, togglePinAnnouncement } = useAnnouncementMutations();
    const announcements = data?.data || [];
    const { data: countersSummary } = useModuleCounters('announcements');
    const counters = countersSummary?.counters;

    const publishedFallback = announcements.filter((item) => item.status === AnnouncementStatus.Published).length;
    const draftFallback = announcements.filter((item) => item.status === AnnouncementStatus.Draft).length;
    const archivedFallback = announcements.filter((item) => item.status === AnnouncementStatus.Archived).length;
    const totalFallback = data?.meta?.total || announcements.length;
    const kpis = [
        {
            key: 'total',
            label: tCommon('kpis.totalAnnouncements'),
            value: getCounterValue(counters, 'total', totalFallback),
            tone: 'default' as const,
        },
        {
            key: 'published',
            label: tCommon('kpis.published'),
            value: getCounterValue(counters, 'published', publishedFallback),
            tone: 'success' as const,
        },
        {
            key: 'draft',
            label: tCommon('kpis.draft'),
            value: getCounterValue(counters, 'draft', draftFallback),
            tone: 'warning' as const,
        },
        {
            key: 'archived',
            label: tCommon('kpis.archived'),
            value: getCounterValue(counters, 'archived', archivedFallback),
            tone: 'destructive' as const,
        },
    ];

    const handleAction = (action: string, announcement: AnnouncementEntity) => {
        switch (action) {
            case 'edit':
                router.push(`/${locale}/admin/announcements/${announcement.id}/edit`);
                break;
            case 'view':
                router.push(`/${locale}/admin/announcements/${announcement.id}`);
                break;
            case 'delete':
                setDeleteId(announcement.id);
                break;
            case 'pin':
                togglePinAnnouncement.mutate({ 
                    id: announcement.id, 
                    isPinned: announcement.isPinned 
                });
                break;
            case 'archive':
                updateAnnouncement.mutate({ 
                    id: announcement.id, 
                    data: { status: AnnouncementStatus.Archived } 
                });
                break;
            case 'restore':
                 updateAnnouncement.mutate({ 
                    id: announcement.id, 
                    data: { status: AnnouncementStatus.Published } 
                });
                break;
        }
    };

    const columns = useAnnouncementColumns(locale, handleAction);

    return (
        <div className="space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <h2 className="text-2xl font-bold tracking-tight">{t('title')}</h2>
                <Button onClick={() => router.push(`/${locale}/admin/announcements/new`)}>
                    <Plus className="mr-2 h-4 w-4" />
                    {t('actions.create')}
                </Button>
            </div>

            <ListKpiBar items={kpis} loading={isLoading} />

            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-border-light bg-surface-elevated p-4 shadow-theme-xs md:grid-cols-4">
                {/* Search */}
                <div className="col-span-1 md:col-span-2">
                    <Input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder={t('actions.search')}
                    />
                </div>

                {/* Type Filter */}
                <div>
                     <NativeSelect
                        value={typeFilter}
                        onChange={(e) => setTypeFilter(e.target.value)}
                    >
                        <option value="all">{t('filters.type')}</option>
                         {Object.values(AnnouncementType).map((type) => (
                            <option key={type} value={type}>{t(`enums.type.${type}`)}</option>
                        ))}
                    </NativeSelect>
                </div>

                {/* Status Filter */}
                <div>
                     <NativeSelect
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                    >
                        <option value="all">{t('filters.status')}</option>
                         {Object.values(AnnouncementStatus).map((status) => (
                            <option key={status} value={status}>{t(`enums.status.${status}`)}</option>
                        ))}
                    </NativeSelect>
                </div>
            </div>

            <DataTable
                columns={columns}
                data={announcements}
                loading={isLoading}
                pagination={{
                    page: page,
                    limit: limit,
                    total: data?.meta?.total || 0,
                    totalPages: data?.meta?.totalPages || 0,
                }}
                onPageChange={setPage}
                onPageSizeChange={(nextLimit) => {
                    setLimit(nextLimit);
                    setPage(1);
                }}
                getRowId={(row) => row.id}
            />
            
           <ConfirmModal
                isOpen={!!deleteId}
                onClose={() => setDeleteId(null)}
                onConfirm={() => {
                    if (deleteId) {
                        deleteAnnouncement.mutate(deleteId, {
                            onSuccess: () => setDeleteId(null)
                        });
                    }
                }}
                title={t('actions.delete')}
                message={t('messages.confirmDelete')}
                confirmText={t('actions.delete')}
                variant="danger"
                isLoading={deleteAnnouncement.isPending}
           />
        </div>
    );
};
