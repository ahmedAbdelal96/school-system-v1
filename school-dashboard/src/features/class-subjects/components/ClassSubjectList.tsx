'use client';

import { useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useMe } from '@/lib/api/hooks/use-auth';
import { useClassSubjectList, useDeleteClassSubject } from '@/lib/api/hooks/use-class-subjects';
import { ClassSubjectTable } from './ClassSubjectTable';
import Button from '@/components/ui/button/Button';
import { PlusIcon } from 'lucide-react';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import { resolveClassLabel, searchClassOptions } from '@/lib/api/entity-lookups';

export default function ClassSubjectList() {
  const t = useTranslations('classSubjects');
  const isAr = useLocale().startsWith('ar');
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;
  const { data: me } = useMe();

  const [page, setPage] = useState(1);
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [limit, setLimit] = useState(10);

  // Filter Query
  const { data, isLoading, error } = useClassSubjectList({
    page,
    limit,
    schoolId: me?.user?.schoolId,
    classId: selectedClass || undefined,
  });

  // Class List for Filters

  const deleteMutation = useDeleteClassSubject();

  const handleDelete = async (id: string) => {
    if (window.confirm(t('messages.confirmDelete'))) {
      await deleteMutation.mutateAsync(id);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header with Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        {/* Fitlers */}
        <div className="w-full sm:w-64">
           <AsyncFilterCombobox
             value={selectedClass}
             placeholder={t('form.classPlaceholder')}
             searchPlaceholder={isAr ? 'ابحث بالاسم أو الكود...' : 'Search by name or code...'}
             minChars={1}
             loadOptions={(search) => searchClassOptions(search, isAr, { schoolId: me?.user?.schoolId })}
             resolveLabel={(id) => resolveClassLabel(id, isAr)}
             onChange={(val) => { setSelectedClass(val as string); setPage(1); }}
           />
        </div>

        {/* Add New Button */}
        <Button
          onClick={() => router.push(`/${locale}/admin/academics/class-subjects/new`)}
          className="w-full sm:w-auto"
          startIcon={<PlusIcon className="h-5 w-5" />}
        >
          {t('actions.add')}
        </Button>
      </div>

      {/* Table */}
      <ClassSubjectTable
        data={data?.data || []}
        loading={isLoading}
        total={data?.meta?.total}
        page={data?.meta?.page}
        limit={data?.meta?.limit}
        totalPages={data?.meta?.totalPages}
        onPageChange={setPage}
        onPageSizeChange={(nextLimit) => {
          setLimit(nextLimit);
          setPage(1);
        }}
        onDelete={handleDelete}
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
