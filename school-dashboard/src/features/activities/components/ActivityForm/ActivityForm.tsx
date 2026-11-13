'use client';

import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { activitySchema, ActivityFormValues } from '../../schemas/activity-schema';
import { ActivityEntity } from '@/types/activities';
import { useCreateActivity, useUpdateActivity } from '@/lib/api/hooks/use-activities';
import { mapContractFieldErrors, normalizeErrorMessages } from '@/shared/forms/api-form-error-mapper';
import Button from '@/components/ui/button/Button';
import Input from '@/components/form/input/InputField';
import TextArea from '@/components/form/input/TextArea';
import Select from '@/components/form/Select';
import {
  FormActions,
  FormSection,
  FormSectionContent,
  FormSectionDescription,
  FormSectionHeader,
  FormSectionTitle,
} from '@/components/ui/form';

interface ActivityFormProps {
  initialData?: ActivityEntity;
  locale: string;
}

const ALLOWED_ACTIVITY_STATUSES = ['Active', 'Inactive', 'Completed'] as const;
type AllowedActivityStatus = (typeof ALLOWED_ACTIVITY_STATUSES)[number];

const coerceActivityStatus = (value?: string): AllowedActivityStatus => {
  const normalized = String(value || '').trim().toLowerCase();
  const mapped =
    normalized === 'inactive'
      ? 'Inactive'
      : normalized === 'completed'
        ? 'Completed'
        : 'Active';
  return ALLOWED_ACTIVITY_STATUSES.includes(mapped as AllowedActivityStatus)
    ? (mapped as AllowedActivityStatus)
    : 'Active';
};

const normalizeStatus = (status?: string): ActivityFormValues['status'] => {
  return coerceActivityStatus(status);
};

export function ActivityForm({ initialData, locale }: ActivityFormProps) {
  const t = useTranslations('activities');
  const router = useRouter();
  const createMutation = useCreateActivity();
  const updateMutation = useUpdateActivity();

  const {
    control,
    handleSubmit,
    setError,
    setFocus,
    clearErrors,
    formState: { errors },
  } = useForm<ActivityFormValues>({
    resolver: zodResolver(activitySchema(t)),
    defaultValues: {
      name: initialData?.name || '',
      nameAr: initialData?.nameAr || '',
      description: initialData?.description || '',
      category: initialData?.category || '',
      location: initialData?.location || '',
      startDate: initialData?.startDate ? new Date(initialData.startDate).toISOString().split('T')[0] : '',
      endDate: initialData?.endDate ? new Date(initialData.endDate).toISOString().split('T')[0] : '',
      maxParticipants: initialData?.maxParticipants || undefined,
      status: normalizeStatus(initialData?.status),
    },
  });

  const onSubmit = async (data: ActivityFormValues) => {
    clearErrors();
    const payload: ActivityFormValues = {
      name: data.name.trim(),
      nameAr: data.nameAr?.trim() || undefined,
      description: data.description?.trim() || undefined,
      category: data.category?.trim() || undefined,
      location: data.location?.trim() || undefined,
      startDate: data.startDate || undefined,
      endDate: data.endDate || undefined,
      maxParticipants: data.maxParticipants ?? undefined,
      // Hard guard: never send unsupported enum values to backend.
      status: coerceActivityStatus(data.status),
    };

    try {
      if (initialData) {
        await updateMutation.mutateAsync({ id: initialData.id, data: payload });
      } else {
        await createMutation.mutateAsync(payload);
      }
      router.push(`/${locale}/admin/activities`);
    } catch (error) {
      const messages = normalizeErrorMessages(error);
      const normalized = messages.join(' ').toLowerCase();

      if (normalized.includes('end date cannot be before start date')) {
        setError('endDate', { type: 'manual', message: t('validation.endDateAfterStartDate') });
        setFocus('endDate');
        return;
      }

      if (normalized.includes('max participants must be at least 1')) {
        setError('maxParticipants', { type: 'manual', message: t('validation.maxParticipantsMin') });
        setFocus('maxParticipants');
        return;
      }

      const mapped = mapContractFieldErrors<ActivityFormValues>(error, setError, [
        {
          field: 'name',
          match: (msg) => msg.includes('name') && (msg.includes('must be a string') || msg.includes('should not be empty')),
          message: t('validation.required'),
        },
        {
          field: 'startDate',
          match: (msg) => msg.includes('startdate') && (msg.includes('must be a valid iso 8601 date string') || msg.includes('must be a valid date string')),
          message: t('validation.invalidDate'),
        },
        {
          field: 'endDate',
          match: (msg) => msg.includes('enddate') && (msg.includes('must be a valid iso 8601 date string') || msg.includes('must be a valid date string')),
          message: t('validation.invalidDate'),
        },
        {
          field: 'status',
          match: (msg) => msg.includes('status') && (msg.includes('must be one of the following values') || msg.includes('must be a valid enum value')),
          message: t('validation.invalidStatus'),
        },
      ]);

      if (mapped) {
        if (normalized.includes('startdate')) setFocus('startDate');
        else if (normalized.includes('enddate')) setFocus('endDate');
        else if (normalized.includes('status')) setFocus('status');
        else setFocus('name');
      }
    }
  };

  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="form-shell">
      <div className="form-page-header">
        <h1 className="form-page-title">
          {initialData ? t('actions.editActivity') : t('navigation.createActivity')}
        </h1>
        <p className="form-page-subtitle">{t('navigation.allActivities')}</p>
      </div>

      <FormSection>
        <FormSectionHeader>
          <FormSectionTitle>
            {initialData ? t('actions.editActivity') : t('navigation.createActivity')}
          </FormSectionTitle>
          <FormSectionDescription>{t('navigation.allActivities')}</FormSectionDescription>
        </FormSectionHeader>
        <FormSectionContent>
          <div className="grid gap-6 md:grid-cols-2">
            <Controller
              name="name"
              control={control}
              render={({ field }) => (
                <Input
                  label={t('fields.name')}
                  {...field}
                  error={!!errors.name}
                  hint={errors.name?.message}
                />
              )}
            />
            
            <Controller
              name="nameAr"
              control={control}
              render={({ field }) => (
                 <Input
                  label={t('fields.nameAr')}
                  {...field}
                  error={!!errors.nameAr}
                  hint={errors.nameAr?.message}
                  className="text-right"
                  dir="rtl"
                />
              )}
            />

            <Controller
              name="category"
              control={control}
              render={({ field }) => (
                <div className="form-field">
                    <label className="form-label">{t('fields.category')}</label>
                    <Select
                        options={[
                            { value: "Sports", label: t('categories.sports') },
                            { value: "Arts", label: t('categories.arts') },
                            { value: "Science", label: t('categories.science') },
                            { value: "Music", label: t('categories.music') },
                            { value: "Other", label: t('categories.other') },
                        ]}
                        value={field.value}
                        onChange={field.onChange}
                        placeholder={t('fields.category')}
                    />
                     {errors.category && <p className="form-error">{errors.category.message}</p>}
                </div>
              )}
            />

            <Controller
              name="status"
              control={control}
              render={({ field }) => (
                <div className="form-field">
                    <label className="form-label">{t('fields.status')}</label>
                    <Select
                        options={[
                            { value: "Active", label: t('status.active') },
                            { value: "Inactive", label: t('status.inactive') },
                            { value: "Completed", label: t('status.completed') },
                        ]}
                        value={field.value}
                        onChange={field.onChange}
                        placeholder={t('fields.status')}
                    />
                     {errors.status && <p className="form-error">{errors.status.message}</p>}
                </div>
              )}
            />

            <Controller
              name="location"
              control={control}
              render={({ field }) => (
                 <Input
                  label={t('fields.location')}
                  {...field}
                  error={!!errors.location}
                  hint={errors.location?.message}
                />
              )}
            />

            <Controller
              name="maxParticipants"
              control={control}
              render={({ field }) => (
                 <Input
                  type="number"
                  label={t('fields.maxParticipants')}
                  {...field}
                  value={field.value || ''}
                  onChange={(e) => field.onChange(e.target.value ? parseInt(e.target.value) : undefined)}
                  error={!!errors.maxParticipants}
                  hint={errors.maxParticipants?.message}
                />
              )}
            />

            <Controller
              name="startDate"
              control={control}
              render={({ field }) => (
                <Input
                  type="date"
                  label={t('fields.startDate')}
                  {...field}
                  error={!!errors.startDate}
                  hint={errors.startDate?.message}
                />
              )}
            />

             <Controller
              name="endDate"
              control={control}
              render={({ field }) => (
                <Input
                  type="date"
                  label={t('fields.endDate')}
                  {...field}
                  error={!!errors.endDate}
                  hint={errors.endDate?.message}
                />
              )}
            />

            <div className="col-span-2">
                 <Controller
                  name="description"
                  control={control}
                  render={({ field }) => (
                    <div className="form-field">
                        <label className="form-label">{t('fields.description')}</label>
                        <TextArea
                            {...field}
                            error={!!errors.description}
                            hint={errors.description?.message}
                        />
                    </div>
                  )}
                />
            </div>

          </div>
        </FormSectionContent>
      </FormSection>

      <FormActions>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.back()}
          disabled={isSubmitting}
        >
          {t('common.cancel') || 'Cancel'}
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (initialData ? t('common.saving') : t('common.creating')) : (initialData ? t('common.save') : t('common.create'))}
        </Button>
      </FormActions>
    </form>
  );
}

