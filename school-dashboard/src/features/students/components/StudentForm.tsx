'use client';

import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useParams, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useUpdateUser } from '@/lib/api/hooks/use-users';
import { editStudentSchema, type EditStudentFormValues } from '@/features/students/utils/validation';
import { mapCommonUserFieldErrors } from '@/shared/forms/api-form-error-mapper';
import { normalizeUserPayload } from '@/shared/forms/normalize-user-payload';
import { studentsApi } from '@/lib/api/students';
import Button from '@/components/ui/button/Button';
import InputField from '@/components/form/input/InputField';
import Label from '@/components/form/Label';
import { StudentEntity } from '@/types/students';
import { toast } from 'sonner';

interface StudentFormProps {
  mode: 'edit';
  initialData?: StudentEntity;
  basePath?: string;
}

export default function StudentForm({ mode, initialData, basePath = '' }: StudentFormProps) {
  const t = useTranslations('students');
  const commonT = useTranslations('common'); // Assuming 'common' for generic cancel/save
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;

  // Conditional Logic for Schema - Update often has fewer required fields (handled by Partial)
  // For now we use create schema for both but in real app edit might be different
  // Data Fetching
  const updateUserMutation = useUpdateUser();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<EditStudentFormValues>({
    resolver: zodResolver(editStudentSchema(t)),
    defaultValues: initialData ? {
      user: {
        fullName: initialData.user?.fullName || '',
        nameAr: '',
        email: initialData.user?.email || '',
        phone: initialData.user?.phone || '',
      },
      birthDate: initialData.birthDate || '',
      gender: initialData.gender || '',
      nationality: initialData.nationality || '',
      address: initialData.address || '',
      nationalId: initialData.nationalId || '',
    } : undefined,
  });

  const onSubmit = async (data: EditStudentFormValues) => {
    try {
      if (initialData) {
         const { user, ...studentData } = data;
         const normalizedUser = normalizeUserPayload({ ...user });
         
         // 1. Update User Data FIRST (Most critical due to unique email constraint)
         if (initialData.userId) {
           await updateUserMutation.mutateAsync({
             id: initialData.userId,
             data: normalizedUser
           });
         }

         // 2. Update only profile fields; placement and lifecycle use dedicated commands.
         await studentsApi.update(initialData.id, studentData);
         
         toast.success(t('messages.updateSuccess'));
         router.push(`/${locale}${basePath}/students`);
      }
    } catch (error: any) {
      const handled = mapCommonUserFieldErrors(error, setError, t, {
        email: 'user.email',
        phone: 'user.phone',
      });

      if (handled) {
        return;
      }

      console.error('Update failed', error);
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
                   placeholder="John Doe"
                />
             </div>
             <div>
                <Label htmlFor="nameAr">{t('form.nameAr')}</Label>
                <InputField
                   id="nameAr"
                   {...register('user.nameAr')}
                   error={!!errors.user?.nameAr?.message}
                   hint={errors.user?.nameAr?.message}
                   placeholder="أحمد علي"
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
                    placeholder="student@school.com"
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
             
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="form-actions">
        <Button 
           type="button" 
           variant="outline" 
           onClick={() => router.back()}
           disabled={isSubmitting}
        >
           {commonT('actions.cancel')}
        </Button>
        <Button 
           type="submit" 
           disabled={isSubmitting}
        >
           {isSubmitting ? commonT('saving') : t('actions.edit')}
        </Button>
      </div>
    </form>
  );
}



