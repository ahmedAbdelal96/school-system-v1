'use client';

import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter, useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useCreateTeacher, useUpdateTeacher } from '@/lib/api/hooks/use-teachers';
import { useMe } from '@/lib/api/hooks/use-auth';
import { useSchoolEmailDomainPolicy } from '@/lib/api/hooks/use-schools';
import { createTeacherSchema, type CreateTeacherFormValues } from '@/features/teachers/utils/validation';
import { mapCommonUserFieldErrors } from '@/shared/forms/api-form-error-mapper';
import { normalizeUserPayload } from '@/shared/forms/normalize-user-payload';
import { applySchoolEmailPolicy } from '@/shared/forms/school-email-policy';
import PasswordPolicyHint from '@/shared/forms/components/PasswordPolicyHint';
import Button from '@/components/ui/button/Button';
import InputField from '@/components/form/input/InputField';
import Label from '@/components/form/Label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { TeacherEntity } from '@/types/teachers';
import { NotificationChannel } from '@/types/teachers';

interface TeacherFormProps {
  mode: 'create' | 'edit';
  initialData?: TeacherEntity;
  basePath?: string;
}

export default function TeacherForm({ mode, initialData, basePath = '/admin' }: TeacherFormProps) {
  const t = useTranslations('teachers');
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;
  const { data: me } = useMe();

  const createMutation = useCreateTeacher({ suppressErrorToast: true });
  const updateMutation = useUpdateTeacher();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
    watch,
    setValue,
    getValues,
  } = useForm<CreateTeacherFormValues>({
    resolver: zodResolver(createTeacherSchema(t)),
    defaultValues: initialData ? {
        user: {
            fullName: initialData.users?.fullName || '',
            nameAr: initialData.users?.nameAr || '',
            email: initialData.users?.email || '',
            phone: initialData.users?.phone || '',
        },
        schoolId: initialData.schoolId,
    } : {
        schoolId: me?.user?.schoolId || '',
        user: {
            fullName: '',
            email: '',
        },
        notification: {
          sendNotification: false,
          channels: [],
          language: 'ar',
        },
    },
  });

  const notificationEnabled = watch('notification.sendNotification') || false;
  const selectedChannels = watch('notification.channels') || [];
  const selectedSchoolId = watch('schoolId');
  const { data: schoolEmailPolicy } = useSchoolEmailDomainPolicy(selectedSchoolId || '');

  React.useEffect(() => {
    if (mode !== 'create') return;
    const currentSchoolId = getValues('schoolId');
    const userSchoolId = me?.user?.schoolId;
    if (!currentSchoolId && userSchoolId) {
      setValue('schoolId', userSchoolId, {
        shouldValidate: true,
        shouldDirty: false,
      });
    }
  }, [mode, me?.user?.schoolId, getValues, setValue]);

  const toggleChannel = (channel: NotificationChannel) => {
    const next = selectedChannels.includes(channel)
      ? selectedChannels.filter((current) => current !== channel)
      : [...selectedChannels, channel];
    setValue('notification.channels', next, {
      shouldValidate: true,
      shouldDirty: true,
    });
  };

  const onSubmit = async (data: CreateTeacherFormValues) => {
    try {
      if (mode === 'create') {
        const emailPolicyCheck = applySchoolEmailPolicy(data.user.email || '', schoolEmailPolicy);
        if (!emailPolicyCheck.ok) {
          setError('user.email', { type: 'manual', message: emailPolicyCheck.message });
          return;
        }

        const payload = {
          ...data,
          user: normalizeUserPayload({ ...data.user, email: emailPolicyCheck.email }),
        };
        if (!payload.notification?.sendNotification) {
          delete (payload as any).notification;
        }

        await createMutation.mutateAsync(payload);
        router.push(`/${locale}${basePath}/teachers`);
      } else if (mode === 'edit' && initialData) {
         // Handle Edit
         // Note: Edit Implementation requires backend support for specific Teacher updates
         // For now, we are focusing on Create as per plan. Edit might just update User info via User module endpoints realistically.
         router.push(`/${locale}${basePath}/teachers`); 
      }
    } catch (error: any) {
      console.error(error);
      const handled = mapCommonUserFieldErrors(error, setError, t, {
        email: 'user.email',
        phone: 'user.phone',
        password: 'user.password',
      });

      if (handled) {
        return;
      }
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="form-shell">
      
      {/* Personal Information Section */}
      <div className="form-section">
        <div className="form-section-header">
          <h3 className="form-section-title">{t('form.personalInfo')}</h3>
        </div>
        <div className="form-section-content grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="space-y-4">
             <div>
                <Label htmlFor="fullName">{t('form.fullName')} <span className="form-required">*</span></Label>
                <InputField
                   id="fullName"
                   {...register('user.fullName')}
                   error={!!errors.user?.fullName?.message}
                   hint={errors.user?.fullName?.message}
                   placeholder="Mohammed Ali"
                />
             </div>
             <div>
                <Label htmlFor="nameAr">{t('form.nameAr')}</Label>
                <InputField
                   id="nameAr"
                   {...register('user.nameAr')}
                   error={!!errors.user?.nameAr?.message}
                   hint={errors.user?.nameAr?.message}
                   placeholder="محمد علي"
                   className="text-right"
                   dir="rtl"
                />
             </div>
          </div>
          <div className="space-y-4">
             <div>
                 <Label htmlFor="email">{t('form.email')} <span className="form-required">*</span></Label>
                 <InputField
                    id="email"
                    type="email"
                    {...register('user.email')}
                    error={!!errors.user?.email?.message}
                    hint={errors.user?.email?.message}
                    placeholder="teacher@school.com"
                 />
             </div>
             <div>
                 <Label htmlFor="phone">{t('form.phone')}</Label>
                 <InputField
                    id="phone"
                    {...register('user.phone')}
                    error={!!errors.user?.phone?.message}
                    hint={errors.user?.phone?.message}
                    placeholder="+966 50 000 0000"
                 />
             </div>
             
             {mode === 'create' && (
               <div>
                  <Label htmlFor="password">{t('form.password')} <span className="text-xs text-text-secondary">({t('form.autoGenerateHint')})</span></Label>
                  <InputField
                     id="password"
                     type="password"
                     {...register('user.password')}
                     error={!!errors.user?.password?.message}
                     hint={errors.user?.password?.message}
                  />
                  {!errors.user?.password?.message && (
                    <PasswordPolicyHint
                      minLengthText={t('validation.passwordMin')}
                      complexityText={t('validation.passwordComplexity')}
                    />
                  )}
               </div>
             )}
          </div>
        </div>
      </div>

      {mode === 'create' && (
        <div className="form-section">
          <div className="form-section-header">
            <h3 className="form-section-title">{t('form.notification.title')}</h3>
          </div>
          <div className="form-section-content space-y-4">

          <label className="inline-flex items-center gap-2 text-sm text-text-secondary">
            <input
              type="checkbox"
              {...register('notification.sendNotification')}
              className="h-4 w-4 rounded border-border-strong text-primary focus:ring-primary"
            />
            {t('form.notification.sendCredentials')}
          </label>

          {notificationEnabled && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>{t('form.notification.channels')}</Label>
                <div className="mt-2 space-y-2">
                  {(Object.values(NotificationChannel) as NotificationChannel[]).map((channel) => (
                    <label key={channel} className="inline-flex items-center gap-2 mr-4 text-sm text-text-secondary">
                      <input
                        type="checkbox"
                        checked={selectedChannels.includes(channel)}
                        onChange={() => toggleChannel(channel)}
                        className="h-4 w-4 rounded border-border-strong text-primary focus:ring-primary"
                      />
                      {t(`form.notification.channelOptions.${channel}`)}
                    </label>
                  ))}
                </div>
                {errors.notification?.channels?.message && (
                  <p className="mt-1 form-error">{errors.notification.channels.message}</p>
                )}
              </div>

              <div>
                <Label>{t('form.notification.language')}</Label>
                <Select
                  value={watch('notification.language') || 'ar'}
                  onValueChange={(value) =>
                    setValue('notification.language', value as 'ar' | 'en', {
                      shouldValidate: true,
                      shouldDirty: true,
                    })
                  }
                >
                  <SelectTrigger className="h-11">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ar">{t('form.notification.languageOptions.ar')}</SelectItem>
                    <SelectItem value="en">{t('form.notification.languageOptions.en')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          </div>
        </div>
      )}

      {/* School Information - Hidden or Readonly for now usually */}
      <input type="hidden" {...register('schoolId')} />

      {/* Actions */}
      <div className="form-actions">
        {errors.schoolId?.message ? (
          <p className="form-error w-full">{errors.schoolId.message}</p>
        ) : null}
        <Button 
           type="button" 
           variant="outline" 
           onClick={() => router.back()}
           disabled={isSubmitting}
        >
           {t('actions.cancel')}
        </Button>
        <Button 
           type="submit" 
           disabled={isSubmitting}
        >
           {isSubmitting ? t('actions.saving') : (mode === 'create' ? t('actions.addNew') : t('actions.edit'))}
        </Button>
      </div>
    </form>
  );
}



