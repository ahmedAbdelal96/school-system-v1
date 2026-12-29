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
  onClose: () => void;
  onSuccess?: () => void;
}

export function AssignTagModal({ isOpen, tagId, onClose, onSuccess }: AssignTagModalProps) {
  const t = useTranslations('nfc');
  const common = useTranslations('common');
  const locale = useLocale();
  const assignMutation = useAssignNfcTag();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const { data: studentsData, isLoading } = useStudentList({
    page: 1,
    limit: 20,
    search: debouncedSearch || undefined,
  });

  const options: ComboboxOption[] = useMemo(
    () =>
      (studentsData?.data || []).map((student) => ({
        value: student.id,
        label: student.user?.fullName || student.id,
        description: [student.gradeLevel?.name, student.class?.name].filter(Boolean).join(' • '),
      })),
    [studentsData?.data],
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
      closeLabel={common('close')}
      className="max-w-2xl p-6"
    >
      <form onSubmit={onSubmit} className="space-y-5">
        <div className="space-y-1">
          <p className="text-sm text-text-secondary">{t('tags.uid')}: <span className="font-mono">{tagId}</span></p>
        </div>

        <div className="space-y-2">
          <label className="form-label">{t('tags.student')}</label>
          <Controller
            control={control}
            name="studentId"
            render={({ field }) => (
              <SearchableCombobox
                value={field.value}
                valueLabel={options.find((option) => option.value === field.value)?.label}
                options={options}
                placeholder={t('common.select')}
                searchPlaceholder={t('actions.search')}
                emptyText={common('messages.noData')}
                loadingText={common('messages.loading')}
                loading={isLoading}
                searchValue={search}
                onSearchChange={setSearch}
                onChange={(value) => field.onChange(value)}
                allowClear
              />
            )}
          />
          {errors.studentId ? <p className="form-error">{errors.studentId.message}</p> : null}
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
