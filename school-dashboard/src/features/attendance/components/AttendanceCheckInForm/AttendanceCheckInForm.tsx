'use client';

import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useMe } from '@/lib/api/hooks/use-auth';
import { useStudentList } from '@/lib/api/hooks/use-students';
import { useCheckIn } from '@/lib/api/hooks/use-attendance';
import { checkInSchema, CheckInFormValues } from '../../utils/validation';
import {
  AttendanceLocationType,
  AttendanceStatus,
  RecordingMethod,
} from '@/types/attendance';
import Button from '@/components/ui/button/Button';
import Input from '@/components/form/input/InputField';
import Select from '@/components/form/Select';
import {
  FormActions,
  FormSection,
  FormSectionContent,
  FormSectionDescription,
  FormSectionHeader,
  FormSectionTitle,
} from '@/components/ui/form';
import { SearchableCombobox } from '@/components/ui/searchable-combobox';

interface AttendanceCheckInFormProps {
  locale: string;
}

export function AttendanceCheckInForm({ locale }: AttendanceCheckInFormProps) {
  const t = useTranslations('attendance');
  const router = useRouter();
  const { data: me } = useMe();
  const checkInMutation = useCheckIn({ suppressErrorToast: true });

  const [studentSearch, setStudentSearch] = useState('');
  const { data: studentsData, isLoading: studentsLoading } = useStudentList({
    page: 1,
    limit: 50,
    search: studentSearch || undefined,
  });

  const students = studentsData?.data || [];
  const studentOptions = students.map((s) => ({
    value: s.id,
    label: s.user?.fullName || s.id,
    description: [s.gradeLevel?.name, s.class?.name].filter(Boolean).join(' — '),
  }));

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CheckInFormValues>({
    resolver: zodResolver(checkInSchema(t)),
    defaultValues: {
      studentId: '',
      status: AttendanceStatus.Present,
      method: RecordingMethod.Manual,
      locationType: undefined,
      locationName: '',
      timestamp: '',
    },
  });

  const onSubmit = async (data: CheckInFormValues) => {
    const schoolId = me?.user?.schoolId;
    if (!schoolId) {
      setError('root', { message: t('messages.schoolIdMissing') });
      return;
    }

    try {
      await checkInMutation.mutateAsync({
        studentId: data.studentId,
        schoolId,
        status: data.status,
        method: data.method,
        locationType: data.locationType || undefined,
        locationName: data.locationName || undefined,
        timestamp: data.timestamp || undefined,
      });
      router.push(`/${locale}/admin/attendance`);
    } catch (error: any) {
      const message = error?.response?.data?.message || t('messages.checkInError');
      setError('root', { message });
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="form-shell">
      <div className="form-page-header">
        <h1 className="form-page-title">{t('form.title')}</h1>
        <p className="form-page-subtitle">{t('form.subtitle')}</p>
      </div>

      {/* Student & Status Section */}
      <FormSection>
        <FormSectionHeader>
          <FormSectionTitle>{t('form.studentSection')}</FormSectionTitle>
          <FormSectionDescription>{t('form.studentSectionDesc')}</FormSectionDescription>
        </FormSectionHeader>
        <FormSectionContent>
          <div className="grid gap-6 md:grid-cols-2">
            {/* Student Selector */}
            <div className="md:col-span-2 form-field">
              <label className="form-label">{t('fields.student')}</label>
              <Controller
                name="studentId"
                control={control}
                render={({ field }) => (
                  <SearchableCombobox
                    value={field.value}
                    options={studentOptions}
                    placeholder={t('form.selectStudent')}
                    searchPlaceholder={t('form.searchStudent')}
                    emptyText={t('form.noStudentFound')}
                    loadingText={t('common.loading')}
                    loading={studentsLoading}
                    onChange={(value) => field.onChange(value)}
                    onSearchChange={setStudentSearch}
                    searchValue={studentSearch}
                    allowClear
                  />
                )}
              />
              {errors.studentId && (
                <p className="form-error">{errors.studentId.message}</p>
              )}
            </div>

            {/* Status */}
            <div className="form-field">
              <label className="form-label">{t('fields.status')}</label>
              <Controller
                name="status"
                control={control}
                render={({ field }) => (
                  <Select
                    options={Object.values(AttendanceStatus).map((s) => ({
                      value: s,
                      label: t(`status.${s.toLowerCase()}`),
                    }))}
                    value={field.value}
                    onChange={field.onChange}
                    placeholder={t('fields.status')}
                  />
                )}
              />
              {errors.status && <p className="form-error">{errors.status.message}</p>}
            </div>

            {/* Recording Method */}
            <div className="form-field">
              <label className="form-label">{t('fields.method')}</label>
              <Controller
                name="method"
                control={control}
                render={({ field }) => (
                  <Select
                    options={Object.values(RecordingMethod).map((m) => ({
                      value: m,
                      label: t(`method.${m.toLowerCase()}`),
                    }))}
                    value={field.value}
                    onChange={field.onChange}
                    placeholder={t('fields.method')}
                  />
                )}
              />
              {errors.method && <p className="form-error">{errors.method.message}</p>}
            </div>
          </div>
        </FormSectionContent>
      </FormSection>

      {/* Location Section */}
      <FormSection>
        <FormSectionHeader>
          <FormSectionTitle>{t('form.locationSection')}</FormSectionTitle>
          <FormSectionDescription>{t('form.locationSectionDesc')}</FormSectionDescription>
        </FormSectionHeader>
        <FormSectionContent>
          <div className="grid gap-6 md:grid-cols-2">
            {/* Location Type */}
            <div className="form-field">
              <label className="form-label">
                {t('fields.locationType')}{' '}
                <span className="text-muted-foreground text-xs">({t('common.optional')})</span>
              </label>
              <Controller
                name="locationType"
                control={control}
                render={({ field }) => (
                  <Select
                    options={[
                      { value: '', label: t('filters.allLocations') },
                      ...Object.values(AttendanceLocationType).map((l) => ({
                        value: l,
                        label: t(`locationType.${l.toLowerCase()}`),
                      })),
                    ]}
                    value={field.value || ''}
                    onChange={(val) => field.onChange(val || undefined)}
                    placeholder={t('form.selectLocation')}
                  />
                )}
              />
            </div>

            {/* Location Name */}
            <div className="form-field">
              <Controller
                name="locationName"
                control={control}
                render={({ field }) => (
                  <Input
                    label={`${t('fields.locationName')} (${t('common.optional')})`}
                    {...field}
                    error={!!errors.locationName}
                    hint={errors.locationName?.message}
                    placeholder={t('form.locationNamePlaceholder')}
                  />
                )}
              />
            </div>

            {/* Custom Timestamp */}
            <div className="form-field">
              <Controller
                name="timestamp"
                control={control}
                render={({ field }) => (
                  <Input
                    type="datetime-local"
                    label={`${t('fields.timestamp')} (${t('common.optional')})`}
                    {...field}
                    error={!!errors.timestamp}
                    hint={errors.timestamp?.message || t('form.timestampHint')}
                  />
                )}
              />
            </div>
          </div>
        </FormSectionContent>
      </FormSection>

      {/* Root error */}
      {errors.root && (
        <div className="rounded-md bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
          {errors.root.message}
        </div>
      )}

      <FormActions>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push(`/${locale}/admin/attendance`)}
        >
          {t('common.cancel')}
        </Button>
        <Button type="submit" disabled={isSubmitting || checkInMutation.isPending}>
          {checkInMutation.isPending ? t('common.saving') : t('actions.recordAttendance')}
        </Button>
      </FormActions>
    </form>
  );
}
