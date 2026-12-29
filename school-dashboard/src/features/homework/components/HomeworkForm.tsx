/**
 * Homework Form Component
 * 
 * Comprehensive form for creating and editing homework assignments.
 * Supports bilingual input, validation, and file attachments.
 * 
 * @component
 */

'use client';

import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import Select from '@/components/form/Select';
import { homeworkSchema, type HomeworkFormData } from '../utils/validation';
import { HomeworkEntity } from '@/types/homework';
import { Loader2 } from 'lucide-react';

interface HomeworkFormProps {
  initialData?: HomeworkEntity;
  onSubmit: (data: HomeworkFormData, file?: File) => void | Promise<void>;
  isLoading?: boolean;
  classes?: Array<{ id: string; name: string; nameAr?: string }>;
  subjects?: Array<{ id: string; name: string; nameAr?: string }>;
  locale?: string;
  title?: string;
}

export function HomeworkForm({
  initialData,
  onSubmit,
  isLoading = false,
  classes = [],
  subjects = [],
  locale = 'en',
  title,
}: HomeworkFormProps) {
  const t = useTranslations('homework');
  const tValidation = useTranslations('homework.validation');
  const [attachmentFile, setAttachmentFile] = React.useState<File | undefined>();

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
  } = useForm<HomeworkFormData>({
    resolver: zodResolver(homeworkSchema((key) => tValidation(key as any))),
    defaultValues: initialData
      ? {
          title: initialData.title,
          titleAr: initialData.titleAr || '',
          description: initialData.description,
          subjectId: initialData.subjectId,
          classId: initialData.classId,
          dueDate: initialData.dueDate.split('T')[0], // Format for input[type="date"]
          totalMarks: initialData.totalMarks || undefined,
          attachmentUrl: initialData.attachmentUrl?.startsWith('upload:') ? '' : (initialData.attachmentUrl || ''),
        }
      : {
          title: '',
          titleAr: '',
          description: '',
          subjectId: '',
          classId: '',
          dueDate: '',
          totalMarks: undefined,
          attachmentUrl: '',
        },
  });

  const selectedClassId = watch('classId');
  const selectedSubjectId = watch('subjectId');

  return (
    <form onSubmit={handleSubmit((data) => onSubmit(data, attachmentFile))} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{title || t('titles.create')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Title (English) */}
          <div>
            <label className="block text-sm font-medium text-text-primary mb-2">
              {t('fields.title')} <span className="text-error-600">*</span>
            </label>
            <Input
              {...register('title')}
              placeholder={t('placeholders.title')}
              error={errors.title?.message}
            />
          </div>

          {/* Title (Arabic) */}
          <div>
            <label className="block text-sm font-medium text-text-primary mb-2">
              {t('fields.titleAr')}
            </label>
            <Input
              {...register('titleAr')}
              placeholder={t('placeholders.titleAr')}
              error={errors.titleAr?.message}
              dir="rtl"
            />
          </div>

          {/* Subject and Class */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Subject */}
            <div>
              <label className="block text-sm font-medium text-text-primary mb-2">
                {t('fields.subject')} <span className="text-error-600">*</span>
              </label>
              <Select
                options={subjects.map((subject) => ({
                  value: subject.id,
                  label:
                    locale === 'ar' && subject.nameAr ? subject.nameAr : subject.name,
                }))}
                value={selectedSubjectId}
                onChange={(value) => setValue('subjectId', value, { shouldValidate: true })}
                placeholder={t('placeholders.selectSubject')}
                error={errors.subjectId?.message}
              />
            </div>

            {/* Class */}
            <div>
              <label className="block text-sm font-medium text-text-primary mb-2">
                {t('fields.class')} <span className="text-error-600">*</span>
              </label>
              <Select
                options={classes.map((cls) => ({
                  value: cls.id,
                  label: locale === 'ar' && cls.nameAr ? cls.nameAr : cls.name,
                }))}
                value={selectedClassId}
                onChange={(value) => setValue('classId', value, { shouldValidate: true })}
                placeholder={t('placeholders.selectClass')}
                error={errors.classId?.message}
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-text-primary mb-2">
              {t('fields.description')} <span className="text-error-600">*</span>
            </label>
            <Textarea
              {...register('description')}
              placeholder={t('placeholders.description')}
              rows={6}
              error={errors.description?.message}
            />
          </div>

          {/* Due Date and Total Marks */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Due Date */}
            <div>
              <label className="block text-sm font-medium text-text-primary mb-2">
                {t('fields.dueDate')} <span className="text-error-600">*</span>
              </label>
              <Input
                type="date"
                {...register('dueDate')}
                error={errors.dueDate?.message}
              />
            </div>

            {/* Total Marks */}
            <div>
              <label className="block text-sm font-medium text-text-primary mb-2">
                {t('fields.totalMarks')}
              </label>
              <Input
                type="number"
                {...register('totalMarks', { valueAsNumber: true })}
                placeholder="0"
                min="0"
                max="1000"
                error={errors.totalMarks?.message}
              />
            </div>
          </div>

          {/* Attachment URL */}
          <div>
            <label htmlFor="homework-attachment" className="block text-sm font-medium text-text-primary mb-2">
              {locale === 'ar' ? 'إرفاق ملف للواجب' : 'Attach a homework file'}
            </label>
            <input id="homework-attachment" type="file" accept=".pdf,.doc,.docx" disabled={isLoading} onChange={(event) => setAttachmentFile(event.target.files?.[0])} className="block min-h-11 w-full text-sm" />
            {attachmentFile && <p className="mb-3 text-sm text-text-muted">{attachmentFile.name}</p>}
            <label className="block text-sm font-medium text-text-primary mb-2">
              {t('fields.attachmentUrl')}
            </label>
            <Input
              type="url"
              disabled={!!attachmentFile}
              {...register('attachmentUrl')}
              placeholder={t('placeholders.attachmentUrl')}
              error={errors.attachmentUrl?.message}
            />
            <p className="text-xs text-text-muted mt-1">
              {locale === 'ar' ? 'يمكنك إرفاق ملف أو إضافة رابط اختياري.' : 'Attach a file or add an optional link.'}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Form Actions */}
      <div className="flex gap-3 justify-end">
        <Button
          type="button"
          variant="outline"
          onClick={() => window.history.back()}
          disabled={isLoading}
        >
          {t('actions.cancel')}
        </Button>
        <Button type="submit" disabled={isLoading}>
          {isLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          {t('actions.save')}
        </Button>
      </div>
    </form>
  );
}
