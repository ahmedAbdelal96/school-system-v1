'use client';

import { useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMe } from '@/lib/api/hooks/use-auth';
import { useClassSubjectList, useDeleteClassSubject } from '@/lib/api/hooks/use-class-subjects';
import { ClassSubjectTable } from './ClassSubjectTable';
import Button from '@/components/ui/button/Button';
import { PlusIcon } from 'lucide-react';
import Select from '@/components/form/Select';
import { useClassList } from '@/lib/api/hooks/use-classes';

export default function ClassSubjectList() {
  const t = useTranslations('classSubjects');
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
  const { data: classesData } = useClassList({ 
    schoolId: me?.user?.schoolId,
    limit: 100 
  });

  const deleteMutation = useDeleteClassSubject();

  const handleDelete = async (id: string) => {
    if (window.confirm(t('messages.confirmDelete'))) {
      await deleteMutation.mutateAsync(id);
    }
  };

  const classOptions = classesData?.data.map(c => ({ value: c.id, label: c.name })) || [];

  return (
    <div className="space-y-6">
      {/* Header with Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        {/* Fitlers */}
        <div className="w-full sm:w-64">
           <Select
              options={[{ value: '', label: 'All Classes' }, ...classOptions]}
              value={selectedClass}
              onChange={(val) => { setSelectedClass(val as string); setPage(1); }}
              placeholder={t('form.classPlaceholder')}
              className="w-full"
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
