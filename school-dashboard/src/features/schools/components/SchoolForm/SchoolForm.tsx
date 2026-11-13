'use client';

import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { schoolSchema, SchoolFormValues } from '../../schemas/school-schema';
import { SchoolEntity } from '@/types/schools';
import { useCreateSchool, useUpdateSchool } from '@/lib/api/hooks/use-schools';
import { mapContractFieldErrors, normalizeErrorMessages } from '@/shared/forms/api-form-error-mapper';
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

interface SchoolFormProps {
  initialData?: SchoolEntity;
  locale: string;
}

export function SchoolForm({ initialData, locale }: SchoolFormProps) {
  const t = useTranslations('schools');
  const router = useRouter();
  const createMutation = useCreateSchool();
  const updateMutation = useUpdateSchool();

  const {
    control,
    handleSubmit,
    setError,
    setFocus,
    clearErrors,
    formState: { errors },
  } = useForm<SchoolFormValues>({
    resolver: zodResolver(schoolSchema(t)),
    defaultValues: {
      name: initialData?.name || '',
      nameAr: initialData?.nameAr || '',
      type: initialData?.type,
      address: initialData?.address || '',
      phone: initialData?.phone || '',
      countryCode: initialData?.countryCode || '',
      email: initialData?.email || '',
      website: initialData?.website || '',
      currency: initialData?.currency || 'SAR',
      status: (initialData?.status as 'Active' | 'Inactive') || 'Active',
    },
  });

  const onSubmit = async (data: SchoolFormValues) => {
    clearErrors();
    const payload = {
      name: data.name.trim(),
      nameAr: data.nameAr.trim(),
      type: data.type,
      address: data.address?.trim() || undefined,
      phone: data.phone?.trim() || undefined,
      countryCode: data.countryCode?.trim() || undefined,
      email: data.email?.trim() || undefined,
      website: data.website?.trim() || undefined,
      currency: data.currency?.trim() || 'SAR',
      status: data.status,
    };

    try {
      if (initialData) {
        await updateMutation.mutateAsync({ id: initialData.id, data: payload });
      } else {
        await createMutation.mutateAsync(payload);
      }
      router.push(`/${locale}/super-admin/schools`);
    } catch (error) {
      const messages = normalizeErrorMessages(error);
      const normalized = messages.join(' ').toLowerCase();

      const mapped = mapContractFieldErrors<SchoolFormValues>(error, setError, [
        {
          field: 'name',
          match: (msg) => msg.toLowerCase().includes('name') && msg.toLowerCase().includes('already'),
          message: t('validation.nameTaken'),
        },
        {
          field: 'email',
          match: (msg) => msg.toLowerCase().includes('email'),
          message: t('validation.invalidEmail'),
        },
      ]);

      if (!mapped && normalized.includes('name')) setFocus('name');
    }
  };

  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="form-shell">
      <div className="form-page-header">
        <h1 className="form-page-title">
          {initialData ? t('actions.editSchool') : t('navigation.createSchool')}
        </h1>
        <p className="form-page-subtitle">{t('navigation.allSchools')}</p>
      </div>

      {/* Basic Info */}
      <FormSection>
        <FormSectionHeader>
          <FormSectionTitle>{t('sections.basicInfo')}</FormSectionTitle>
          <FormSectionDescription>{t('sections.basicInfoDesc')}</FormSectionDescription>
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
              name="type"
              control={control}
              render={({ field }) => (
                <div className="form-field">
                  <label className="form-label">{t('fields.type')}</label>
                  <Select
                    options={[
                      { value: 'Public', label: t('types.public') },
                      { value: 'Private', label: t('types.private') },
                      { value: 'International', label: t('types.international') },
                    ]}
                    value={field.value || ''}
                    onChange={field.onChange}
                    placeholder={t('common.select')}
                  />
                  {errors.type && <p className="form-error">{errors.type.message}</p>}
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
                      { value: 'Active', label: t('status.active') },
                      { value: 'Inactive', label: t('status.inactive') },
                    ]}
                    value={field.value || 'Active'}
                    onChange={field.onChange}
                    placeholder={t('fields.status')}
                  />
                  {errors.status && <p className="form-error">{errors.status.message}</p>}
                </div>
              )}
            />
            <Controller
              name="currency"
              control={control}
              render={({ field }) => (
                <Input
                  label={t('fields.currency')}
                  {...field}
                  maxLength={3}
                  placeholder="SAR"
                  disabled={Boolean(initialData?.currencyLocked)}
                  error={!!errors.currency}
                  hint={
                    errors.currency?.message ||
                    (initialData?.currencyLocked ? t('messages.currencyLocked') : undefined)
                  }
                />
              )}
            />
          </div>
        </FormSectionContent>
      </FormSection>

      {/* Contact Info */}
      <FormSection>
        <FormSectionHeader>
          <FormSectionTitle>{t('sections.contact')}</FormSectionTitle>
          <FormSectionDescription>{t('sections.contactDesc')}</FormSectionDescription>
        </FormSectionHeader>
        <FormSectionContent>
          <div className="grid gap-6 md:grid-cols-2">
            <Controller
              name="email"
              control={control}
              render={({ field }) => (
                <Input
                  type="email"
                  label={t('fields.email')}
                  {...field}
                  error={!!errors.email}
                  hint={errors.email?.message}
                />
              )}
            />
            <Controller
              name="phone"
              control={control}
              render={({ field }) => (
                <Input
                  label={t('fields.phone')}
                  {...field}
                  error={!!errors.phone}
                  hint={errors.phone?.message}
                />
              )}
            />
            <Controller
              name="countryCode"
              control={control}
              render={({ field }) => (
                <Input
                  label={t('fields.countryCode')}
                  {...field}
                  placeholder="+966"
                  error={!!errors.countryCode}
                  hint={errors.countryCode?.message}
                />
              )}
            />
            <Controller
              name="website"
              control={control}
              render={({ field }) => (
                <Input
                  label={t('fields.website')}
                  {...field}
                  placeholder="https://"
                  error={!!errors.website}
                  hint={errors.website?.message}
                />
              )}
            />
            <div className="md:col-span-2">
              <Controller
                name="address"
                control={control}
                render={({ field }) => (
                  <Input
                    label={t('fields.address')}
                    {...field}
                    error={!!errors.address}
                    hint={errors.address?.message}
                  />
                )}
              />
            </div>
          </div>
        </FormSectionContent>
      </FormSection>

      <FormActions>
        <Button type="button" variant="outline" onClick={() => router.back()} disabled={isSubmitting}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? initialData ? t('common.saving') : t('common.creating')
            : initialData ? t('common.save') : t('common.create')}
        </Button>
      </FormActions>
    </form>
  );
}
