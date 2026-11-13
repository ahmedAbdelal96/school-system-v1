'use client';

import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useParams, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useUpdateStudent } from '@/lib/api/hooks/use-students';
import { useUpdateUser } from '@/lib/api/hooks/use-users';
import { createStudentSchema, type CreateStudentFormValues } from '@/features/students/utils/validation';
import { mapCommonUserFieldErrors } from '@/shared/forms/api-form-error-mapper';
import { normalizeUserPayload } from '@/shared/forms/normalize-user-payload';
import { useMe } from '@/lib/api/hooks/use-auth';
import { useGradeLevels, useClassesByGrade } from '@/lib/api/hooks/use-academic';
import Button from '@/components/ui/button/Button';
import InputField from '@/components/form/input/InputField';
import Label from '@/components/form/Label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { StudentEntity, StudentStatus } from '@/types/students';
import { toast } from 'sonner';

interface StudentFormProps {
  mode: 'edit';
  initialData?: StudentEntity;
  basePath?: string;
}

export default function StudentForm({ mode, initialData, basePath = '' }: StudentFormProps) {
  const NONE_OPTION_VALUE = '__none__';
  const t = useTranslations('students');
  const commonT = useTranslations('common'); // Assuming 'common' for generic cancel/save
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;

  const updateMutation = useUpdateStudent({ suppressErrorToast: true, suppressSuccessToast: true });

  // Conditional Logic for Schema - Update often has fewer required fields (handled by Partial)
  // For now we use create schema for both but in real app edit might be different
  // Data Fetching
  const { data: me } = useMe();
  const updateUserMutation = useUpdateUser();

  const {
    register,
    handleSubmit,
    setError,
    watch, // Added watch
    setValue, // Added setValue
    formState: { errors, isSubmitting },
    reset,
  } = useForm<CreateStudentFormValues>({
    resolver: zodResolver(createStudentSchema(t)),
    defaultValues: initialData ? {
      user: {
        fullName: initialData.user?.fullName || '',
        nameAr: '',
        email: initialData.user?.email || '',
        phone: initialData.user?.phone || '',
      },
      schoolId: initialData.schoolId,
      gradeLevelId: initialData.gradeLevelId || '',
      classId: initialData.classId || '',
      status: initialData.status,
      notification: {
        sendNotification: false,
        channels: [],
        language: 'ar',
      },
    } : {
      status: StudentStatus.Active,
      // School ID will be set via effect or user context, empty for now to avoid hardcoding
      schoolId: '', 
      gradeLevelId: '',
      classId: '',
      notification: {
        sendNotification: false,
        channels: [],
        language: 'ar',
      },
    },
  });

  // Dynamic Data
  const selectedGradeLevel = watch('gradeLevelId');
  const { data: gradeLevels } = useGradeLevels(me?.user?.schoolId || initialData?.schoolId);
  const { data: classes } = useClassesByGrade(selectedGradeLevel);

  const onSubmit = async (data: CreateStudentFormValues) => {
    try {
      if (initialData) {
         const { user, notification: _notification, ...studentData } = data;
         const normalizedUser = normalizeUserPayload({ ...user });
         
         // 1. Update User Data FIRST (Most critical due to unique email constraint)
         if (initialData.userId) {
           await updateUserMutation.mutateAsync({
             id: initialData.userId,
             data: normalizedUser
           });
         }

         // 2. If User update succeeded, Update Student Data
         await updateMutation.mutateAsync({
             id: initialData.id,
             data: studentData
         });
         
         toast.success(t('messages.updateSuccess'));
         router.push(`/${locale}${basePath}/students`);
      }
    } catch (error: any) {
      const handled = mapCommonUserFieldErrors(error, setError, t, {
        email: 'user.email',
        phone: 'user.phone',
        password: 'user.password',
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

      {/* Academic Information Section */}
      <div className="form-section">
        <div className="form-section-header">
          <h3 className="form-section-title">{t('form.academicInfo')}</h3>
        </div>
        <div className="form-section-content grid grid-cols-1 gap-6 md:grid-cols-2">
           <div>
               <Label htmlFor="gradeLevelId">{t('form.gradeLevel')} <span className="form-required">*</span></Label>
               <Select
                 value={selectedGradeLevel || undefined}
                 onValueChange={(value) => {
                   setValue('gradeLevelId', value, { shouldValidate: true, shouldDirty: true });
                   setValue('classId', '', { shouldValidate: true, shouldDirty: true });
                 }}
               >
                 <SelectTrigger className="h-11">
                   <SelectValue placeholder={t('form.selectGrade')} />
                 </SelectTrigger>
                 <SelectContent>
                   {gradeLevels?.data?.map((grade: any) => (
                     <SelectItem key={grade.id} value={grade.id}>
                       {grade.name}
                     </SelectItem>
                   ))}
                 </SelectContent>
               </Select>
               {errors.gradeLevelId && <p className="form-error">{errors.gradeLevelId.message}</p>}
           </div>
           <div>
               <Label htmlFor="classId">{t('form.class')}</Label>
               <Select
                 value={watch('classId') || NONE_OPTION_VALUE}
                 onValueChange={(value) =>
                   setValue('classId', value === NONE_OPTION_VALUE ? '' : value, {
                     shouldValidate: true,
                     shouldDirty: true,
                   })
                 }
                 disabled={!selectedGradeLevel}
               >
                 <SelectTrigger className="h-11">
                   <SelectValue placeholder={t('form.selectClass')} />
                 </SelectTrigger>
                 <SelectContent>
                   <SelectItem value={NONE_OPTION_VALUE}>{t('form.selectClass')}</SelectItem>
                   {classes?.data?.map((cls: any) => (
                     <SelectItem key={cls.id} value={cls.id}>
                       {cls.name}
                     </SelectItem>
                   ))}
                 </SelectContent>
               </Select>
               {errors.classId && <p className="form-error">{errors.classId.message}</p>}
           </div>
           <div>
              <Label htmlFor="status">{t('form.status')}</Label>
              <Select
                value={watch('status') || StudentStatus.Active}
                onValueChange={(value) =>
                  setValue('status', value as StudentStatus, {
                    shouldValidate: true,
                    shouldDirty: true,
                  })
                }
              >
                <SelectTrigger className="h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.values(StudentStatus).map((status) => (
                    <SelectItem key={status} value={status}>
                      {t(`status.${status.toLowerCase()}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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



