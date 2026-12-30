'use client';

import { useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useMe } from '@/lib/api/hooks/use-auth';
import { useTeacherSubjectList, useDeleteTeacherSubject, useRestoreTeacherSubject } from '@/lib/api/hooks/use-teacher-subjects';
import { TeacherSubjectTable } from './TeacherSubjectTable';
import Button from '@/components/ui/button/Button';
import { PlusIcon } from 'lucide-react';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import { resolveTeacherLabel, searchTeacherOptions } from '@/lib/api/entity-lookups';

export default function TeacherSubjectList() {
  const t = useTranslations('teacherSubjects');
  const isAr = useLocale().startsWith('ar');
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;
  const { data: me } = useMe();

  const [page, setPage] = useState(1);
  const [selectedTeacher, setSelectedTeacher] = useState<string>('');
  const [limit, setLimit] = useState(10);

  // Filter Query
  const { data, isLoading, error } = useTeacherSubjectList({
    page,
    limit,
    schoolId: me?.user?.schoolId,
    teacherId: selectedTeacher || undefined,
    includeDeleted: true,
  });

  // Teacher List for Filters

  const deleteMutation = useDeleteTeacherSubject();
  const restoreMutation = useRestoreTeacherSubject();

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
        {/* Filters */}
        <div className="w-full sm:w-64">
           <div className="space-y-1">
             <label className="text-sm font-medium text-text-secondary">{t('table.teacherName')}</label>
             <AsyncFilterCombobox
               value={selectedTeacher}
               placeholder={t('form.teacherPlaceholder')}
               searchPlaceholder={isAr ? 'ابحث بالاسم أو الكود...' : 'Search by name or code...'}
               minChars={1}
               loadOptions={(search) => searchTeacherOptions(search, isAr)}
               resolveLabel={(id) => resolveTeacherLabel(id, isAr)}
               onChange={(val) => { setSelectedTeacher(val as string); setPage(1); }}
             />
           </div>
        </div>

        {/* Add New Button */}
        <Button
          onClick={() => router.push(`/${locale}/admin/academics/teacher-subjects/new`)}
          className="w-full sm:w-auto mt-6" // align with filter input
          startIcon={<PlusIcon className="h-5 w-5" />}
        >
          {t('actions.add')}
        </Button>
      </div>

      {/* Table */}
      <TeacherSubjectTable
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
