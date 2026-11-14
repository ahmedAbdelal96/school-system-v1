'use client';

import { useMemo, useState, type ChangeEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Download, Eye, Trash2, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable } from '@/components/ui/data-table/DataTable';
import type { ColumnDef } from '@/components/ui/data-table/types';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import Select from '@/components/form/Select';
import Badge from '@/components/ui/badge';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import {
  FILE_ACCESS_OPTIONS,
  FILE_CATEGORY_OPTIONS,
  type FileAccessLevel,
  type FileCategory,
  type QueryUploadsDto,
  type UploadEntity,
} from '@/types/uploads-storage';
import {
  useDeleteUpload,
  useHardDeleteUpload,
  useRestoreUpload,
  useUploadFile,
  useUploadsList,
  useUploadsStats,
} from '@/lib/api/hooks/use-uploads-storage';
import { openAuthenticatedUpload } from '@/lib/api/uploads-storage';

interface UploadsStoragePageProps {
  locale: string;
}

function formatBytes(bytes: number): string {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, index);
  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[index]}`;
}

export default function UploadsStoragePage({ locale }: UploadsStoragePageProps) {
  const t = useTranslations('uploadsStorage');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [category, setCategory] = useState<FileCategory>('Document');
  const [accessLevel, setAccessLevel] = useState<FileAccessLevel>('Private');
  const [relatedEntity, setRelatedEntity] = useState('');

  const [filters, setFilters] = useState<QueryUploadsDto>({
    page: 1,
    limit: 10,
    includeDeleted: false,
  });

  const uploadsQuery = useUploadsList(filters);
  const statsQuery = useUploadsStats();
  const uploadMutation = useUploadFile();
  const deleteMutation = useDeleteUpload();
  const hardDeleteMutation = useHardDeleteUpload();
  const restoreMutation = useRestoreUpload();

  const columns = useMemo<ColumnDef<UploadEntity>[]>(
    () => [
      {
        id: 'originalName',
        header: t('table.file'),
        accessor: (row) => row.originalName,
        cell: (row) => (
          <div className="min-w-0">
            <p className="truncate font-medium text-text-primary">{row.originalName}</p>
            <p className="truncate text-xs text-text-secondary">{row.mimeType}</p>
          </div>
        ),
      },
      {
        id: 'category',
        header: t('table.category'),
        accessor: (row) => row.category,
        cell: (row) => (
          <Badge size="sm" color="info">
            {row.category}
          </Badge>
        ),
      },
      {
        id: 'accessLevel',
        header: t('table.accessLevel'),
        accessor: (row) => row.accessLevel,
      },
      {
        id: 'size',
        header: t('table.size'),
        accessor: (row) => row.size,
        cell: (row) => <span className="text-xs text-text-secondary">{formatBytes(row.size)}</span>,
      },
      {
        id: 'uploadedAt',
        header: t('table.uploadedAt'),
        accessor: (row) => row.uploadedAt,
        cell: (row) => {
          const date = new Date(row.uploadedAt);
          if (Number.isNaN(date.getTime())) return '-';
          return new Intl.DateTimeFormat(locale.startsWith('ar') ? 'ar-EG' : 'en-US', {
            dateStyle: 'medium',
            timeStyle: 'short',
          }).format(date);
        },
      },
      {
        id: 'status',
        header: t('table.status'),
        accessor: (row) => row.isDeleted,
        cell: (row) =>
          row.isDeleted ? (
            <Badge size="sm" color="warning">
              {t('status.deleted')}
            </Badge>
          ) : (
            <Badge size="sm" color="success">
              {t('status.active')}
            </Badge>
          ),
      },
    ],
    [locale, t],
  );

  const kpis = [
    {
      key: 'total',
      label: t('kpis.total'),
      value: statsQuery.data?.total ?? 0,
      tone: 'default' as const,
    },
    {
      key: 'active',
      label: t('kpis.active'),
      value: statsQuery.data?.active ?? 0,
      tone: 'success' as const,
    },
    {
      key: 'deleted',
      label: t('kpis.deleted'),
      value: statsQuery.data?.deleted ?? 0,
      tone: 'warning' as const,
    },
    {
      key: 'size',
      label: t('kpis.storageSize'),
      value: formatBytes(statsQuery.data?.totalSize ?? 0),
      tone: 'info' as const,
    },
  ];

  const isUploading = uploadMutation.isPending;
  const isActionPending = deleteMutation.isPending || hardDeleteMutation.isPending || restoreMutation.isPending;

  const handleFileSelection = (event: ChangeEvent<HTMLInputElement>) => {
    setSelectedFile(event.currentTarget.files?.[0] || null);
  };

  const openUpload = async (upload: UploadEntity, download: boolean) => {
    try {
      await openAuthenticatedUpload(upload.id, upload.originalName, download);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('messages.downloadError'));
    }
  };

  const onUpload = async () => {
    if (!selectedFile) return;

    await uploadMutation.mutateAsync({
      file: selectedFile,
      category,
      accessLevel,
      relatedEntity: relatedEntity || undefined,
    });

    setSelectedFile(null);
    const inputEl = document.getElementById('uploads-storage-file-input') as HTMLInputElement | null;
    if (inputEl) inputEl.value = '';
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
        <p className="text-text-secondary">
          {t('description')} {statsQuery.data?.provider ? `(${t('provider')}: ${statsQuery.data.provider})` : ''}
        </p>
      </div>

      <ListKpiBar items={kpis} loading={statsQuery.isLoading} />

      <section className="space-y-4 rounded-xl border border-border-light bg-surface-primary p-4">
        <h2 className="text-lg font-semibold text-text-primary">{t('uploadForm.title')}</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <label className="form-label">{t('uploadForm.file')}</label>
            <input
              id="uploads-storage-file-input"
              type="file"
              onChange={handleFileSelection}
              onInput={handleFileSelection}
              className="h-11 w-full rounded-xl border border-border-strong bg-surface-primary px-4 py-2 text-sm text-text-primary file:me-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-white"
            />
          </div>

          <Select
            label={t('uploadForm.category')}
            options={FILE_CATEGORY_OPTIONS.map((item) => ({ value: item, label: item }))}
            value={category}
            onChange={(value) => setCategory(value as FileCategory)}
          />

          <Select
            label={t('uploadForm.accessLevel')}
            options={FILE_ACCESS_OPTIONS.map((item) => ({ value: item, label: item }))}
            value={accessLevel}
            onChange={(value) => setAccessLevel(value as FileAccessLevel)}
          />

          <div className="space-y-1.5">
            <label className="form-label">{t('uploadForm.relatedEntity')}</label>
            <Input
              value={relatedEntity}
              onChange={(event) => setRelatedEntity(event.target.value)}
              placeholder={t('uploadForm.relatedEntityPlaceholder')}
            />
          </div>
        </div>

        <div className="flex items-center justify-end">
          <Button onClick={onUpload} disabled={!selectedFile || isUploading}>
            {isUploading ? t('uploadForm.uploading') : t('uploadForm.upload')}
          </Button>
        </div>
      </section>

      <section className="space-y-4 rounded-xl border border-border-light bg-surface-primary p-4">
        <div className="grid gap-3 md:grid-cols-3">
          <Select
            label={t('filters.category')}
            options={[
              { value: '__all__', label: t('filters.allCategories') },
              ...FILE_CATEGORY_OPTIONS.map((item) => ({ value: item, label: item })),
            ]}
            value={filters.category || '__all__'}
            onChange={(value) =>
              setFilters((prev) => ({
                ...prev,
                page: 1,
                category: value === '__all__' ? undefined : (value as FileCategory),
              }))
            }
          />

          <Select
            label={t('filters.accessLevel')}
            options={[
              { value: '__all__', label: t('filters.allAccessLevels') },
              ...FILE_ACCESS_OPTIONS.map((item) => ({ value: item, label: item })),
            ]}
            value={filters.accessLevel || '__all__'}
            onChange={(value) =>
              setFilters((prev) => ({
                ...prev,
                page: 1,
                accessLevel: value === '__all__' ? undefined : (value as FileAccessLevel),
              }))
            }
          />

          <Select
            label={t('filters.deleted')}
            options={[
              { value: 'active', label: t('filters.activeOnly') },
              { value: 'all', label: t('filters.includeDeleted') },
            ]}
            value={filters.includeDeleted ? 'all' : 'active'}
            onChange={(value) =>
              setFilters((prev) => ({
                ...prev,
                page: 1,
                includeDeleted: value === 'all',
              }))
            }
          />
        </div>

        <DataTable
          data={uploadsQuery.data?.data ?? []}
          columns={columns}
          loading={uploadsQuery.isLoading}
          error={uploadsQuery.error as Error}
          emptyState={{
            title: t('table.emptyTitle'),
            description: t('table.emptyDescription'),
          }}
          pagination={{
            page: uploadsQuery.data?.meta.page || 1,
            limit: uploadsQuery.data?.meta.limit || 10,
            total: uploadsQuery.data?.meta.total || 0,
            totalPages: uploadsQuery.data?.meta.totalPages || 1,
          }}
          onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
          onPageSizeChange={(limit) => setFilters((prev) => ({ ...prev, limit, page: 1 }))}
          getRowId={(row) => row.id}
          rowActions={(row) => (
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void openUpload(row, false)}
                title={t('actions.view')}
              >
                <Eye className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void openUpload(row, true)}
                title={t('actions.download')}
              >
                <Download className="h-4 w-4" />
              </Button>
              {row.isDeleted ? (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={isActionPending}
                  onClick={() => restoreMutation.mutate(row.id)}
                  title={t('actions.restore')}
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={isActionPending}
                  onClick={() => deleteMutation.mutate(row.id)}
                  title={t('actions.delete')}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}

              <Button
                variant="ghost"
                size="sm"
                disabled={isActionPending}
                onClick={() => hardDeleteMutation.mutate(row.id)}
                title={t('actions.hardDelete')}
                className="text-error-600 hover:text-error-700"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          )}
        />
      </section>
    </div>
  );
}
