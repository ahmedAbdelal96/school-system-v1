'use client';

import { useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMe } from '@/lib/api/hooks/use-auth';
import { useGradeLevelList, useDeleteGradeLevel, useRestoreGradeLevel } from '@/lib/api/hooks/use-grade-levels';
import { GradeLevelTable } from './GradeLevelTable';
import Button from '@/components/ui/button/Button';
import Input from '@/components/form/input/InputField';
import { PlusIcon, Search } from 'lucide-react';

interface GradeLevelListProps {
  basePath?: string;
}

export default function GradeLevelList({ basePath = '' }: GradeLevelListProps) {
  const t = useTranslations('gradeLevels');
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;
  const { data: me } = useMe();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(10);

  const { data, isLoading, error } = useGradeLevelList({
    page,
    limit,
    search: search || undefined,
    schoolId: me?.user?.schoolId,
    sortBy: 'displayOrder',
    sortOrder: 'asc',
    includeDeleted: true, // Allow admins to see and restore deleted items
  });

  const deleteMutation = useDeleteGradeLevel();
  const restoreMutation = useRestoreGradeLevel();

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handleDelete = async (id: string) => {
    if (window.confirm(t('messages.confirmDelete'))) {
      await deleteMutation.mutateAsync(id);
    }
  };

  const handleRestore = async (id: string) => {
    await restoreMutation.mutateAsync(id);
  };

  return (
    <div className="space-y-6">
      {/* Header with Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        {/* Search */}
        <div className="relative w-full sm:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500 z-10" />
          <Input
            placeholder={t('table.name')}
            value={search}
            onChange={handleSearch}
            className="pl-10"
          />
        </div>

        {/* Add New Button */}
        <Button
          onClick={() => router.push(`${basePath}/grade-levels/new`)}
          className="w-full sm:w-auto"
          startIcon={<PlusIcon className="h-5 w-5" />}
        >
          {t('actions.add')}
        </Button>
      </div>

      {/* Grade Levels Table */}
      <GradeLevelTable
        data={data?.data || []}
        loading={isLoading}
        total={data?.total}
        page={data?.page}
        limit={data?.limit}
        totalPages={data?.totalPages}
        onPageChange={setPage}
        onPageSizeChange={(nextLimit) => {
          setLimit(nextLimit);
          setPage(1);
        }}
        onDelete={handleDelete}
        onRestore={handleRestore}
      />

      {/* Error State */}
      {error && (
        <div className="text-center py-8">
          <p className="text-error-600">{t('messages.createError')}</p>
        </div>
      )}
    </div>
  );
}
