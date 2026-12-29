'use client';

import { useEffect, useMemo, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import { Modal } from '@/components/ui/modal';
import Button from '@/components/ui/button/Button';
import { SearchableCombobox, type ComboboxOption } from '@/components/ui/searchable-combobox';
import { FormActions } from '@/components/ui/form';
import { useStudentList } from '@/lib/api/hooks/use-students';
import { useAssignNfcTag } from '@/lib/api/hooks/use-nfc';
import { assignNfcTagSchema, type AssignNfcTagFormValues } from '../utils/validation';

interface AssignTagModalProps {
  isOpen: boolean;
  tagId: string;
  tagUid: string;
  onClose: () => void;
  onSuccess?: () => void;
}

export function AssignTagModal({ isOpen, tagId, tagUid, onClose, onSuccess }: AssignTagModalProps) {
  const t = useTranslations('nfc');
  const common = useTranslations('common');
  const locale = useLocale();
  const assignMutation = useAssignNfcTag();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedStudentLabel, setSelectedStudentLabel] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const {
    data: studentsData,
    isLoading,
    isFetching,
    error: studentsError,
    refetch,
  } = useStudentList({
    page: 1,
    limit: 20,
    search: debouncedSearch || undefined,
  }, { enabled: isOpen });
  const studentsErrorStatus = (studentsError as { response?: { status?: number } } | null)?.response?.status;

  const options: ComboboxOption[] = useMemo(
    () =>
      (studentsData?.data || []).map((student) => ({
        value: student.id,
        label: [
          locale === 'ar'
            ? student.user?.nameAr || student.user?.fullName
            : student.user?.fullName || student.user?.nameAr,
          student.studentCode,
        ].filter(Boolean).join(' · '),
        description: [
          student.gradeLevel?.nameAr || student.gradeLevel?.name,
          student.class?.nameAr || student.class?.name,
        ].filter(Boolean).join(' • '),
      })),
    [locale, studentsData?.data],
  );

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AssignNfcTagFormValues>({
    resolver: zodResolver(assignNfcTagSchema(t)),
    defaultValues: { studentId: '' },
  });

  const handleClose = () => {
    reset({ studentId: '' });
    setSearch('');
    setDebouncedSearch('');
    setSelectedStudentLabel('');
    onClose();
  };

  const onSubmit = handleSubmit(async (values) => {
    await assignMutation.mutateAsync({ id: tagId, payload: values });
    handleClose();
    onSuccess?.();
  });

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={t('actions.assign')}
      description={<>{t('tags.uid')}: <bdi dir="ltr" className="font-mono">{tagUid}</bdi></>}
      closeLabel={common('actions.close')}
      overflowVisible
      className="max-w-2xl p-6"
    >
      <form onSubmit={onSubmit} className="space-y-5">
        <div className="space-y-2">
          <label className="form-label">{t('tags.student')}</label>
          <Controller
            control={control}
            name="studentId"
            render={({ field }) => (
              <SearchableCombobox
                value={field.value}
                valueLabel={options.find((option) => option.value === field.value)?.label || selectedStudentLabel}
                options={options}
                placeholder={t('common.select')}
                searchPlaceholder={t('assign.searchStudent')}
                emptyText={studentsError
                  ? studentsErrorStatus === 403 ? t('assign.studentsForbidden') : t('assign.studentsLoadError')
                  : debouncedSearch ? t('assign.noSearchResults') : t('assign.noStudents')}
                loadingText={common('messages.loading')}
                loading={isLoading || isFetching}
                searchValue={search}
                onSearchChange={setSearch}
                onChange={(value, option) => {
                  field.onChange(value);
                  setSelectedStudentLabel(option?.label || '');
                }}
                allowClear
              />
            )}
          />
          {errors.studentId ? <p className="form-error">{errors.studentId.message}</p> : null}
          {studentsError ? (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-error-500/30 bg-error-500/5 px-3 py-2">
              <p className="text-sm text-error-600">
                {studentsErrorStatus === 403 ? t('assign.studentsForbidden') : t('assign.studentsLoadError')}
              </p>
              <Button type="button" size="sm" variant="outline" onClick={() => refetch()} disabled={isFetching}>
                {common('retry')}
              </Button>
            </div>
          ) : null}
        </div>

        <FormActions>
          <Button type="button" variant="outline" onClick={handleClose} disabled={isSubmitting || assignMutation.isPending}>
            {common('cancel')}
          </Button>
          <Button type="submit" disabled={isSubmitting || assignMutation.isPending}>
            {isSubmitting || assignMutation.isPending ? common('saving') : t('actions.assign')}
          </Button>
        </FormActions>
      </form>
    </Modal>
  );
}

export default AssignTagModal;
