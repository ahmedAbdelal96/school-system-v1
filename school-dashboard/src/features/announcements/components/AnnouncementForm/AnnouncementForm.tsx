'use client';

import { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import {
  AnnouncementEntity,
  AnnouncementType,
  PriorityLevel,
  CreateAnnouncementDto,
  UpdateAnnouncementDto,
} from '@/types/announcements';
import Button from '@/components/ui/button/Button';
import { useDropzone } from 'react-dropzone';
import { X, UploadCloud } from 'lucide-react';
import { useAnnouncementMutations } from '@/lib/api/hooks/use-announcements';
import { Input } from '@/components/ui/input';
import NativeSelect from '@/components/ui/native-select';

const createSchema = (t: (key: string) => string) => {
  return z.object({
    title: z.string().min(3, t('validation.titleRequired')),
    titleAr: z.string().optional(),
    content: z.string().min(10, t('validation.contentRequired')),
    contentAr: z.string().optional(),
    type: z.nativeEnum(AnnouncementType, { errorMap: () => ({ message: t('validation.typeRequired') }) }),
    priority: z.nativeEnum(PriorityLevel, { errorMap: () => ({ message: t('validation.priorityRequired') }) }),
    allowComments: z.boolean().optional(),
    allowReactions: z.boolean().optional(),
  });
};

type FormValues = z.infer<ReturnType<typeof createSchema>>;

interface AnnouncementFormProps {
  initialData?: AnnouncementEntity;
  isEdit?: boolean;
  locale: string;
}

export const AnnouncementForm: React.FC<AnnouncementFormProps> = ({
  initialData,
  isEdit = false,
  locale
}) => {
  const t = useTranslations('announcements');
  const router = useRouter();
  const { createAnnouncement, updateAnnouncement } = useAnnouncementMutations();

  const form = useForm<FormValues>({
    resolver: zodResolver(createSchema(t)),
    defaultValues: {
      title: initialData?.title || '',
      titleAr: initialData?.titleAr || '',
      content: initialData?.content || '',
      contentAr: initialData?.contentAr || '',
      type: initialData?.type || AnnouncementType.General,
      priority: initialData?.priority || PriorityLevel.Medium,
      allowComments: initialData?.allowComments ?? true,
      allowReactions: initialData?.allowReactions ?? true,
    },
  });

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = form;

  const { getRootProps, getInputProps, acceptedFiles } = useDropzone({
    maxFiles: 5,
    maxSize: 5 * 1024 * 1024, // 5MB
  });

  const onSubmit = async (data: FormValues) => {
    const payload: CreateAnnouncementDto = {
      type: data.type,
      priority: data.priority,
      title: data.title,
      titleAr: data.titleAr || undefined,
      content: data.content,
      contentAr: data.contentAr || undefined,
      targetAudience: { roles: ['student', 'teacher', 'parent'] },
      allowComments: data.allowComments ?? true,
      allowReactions: data.allowReactions ?? true,
    };
    
    if (isEdit && initialData) {
      const updatePayload: UpdateAnnouncementDto = payload;
      await updateAnnouncement.mutateAsync({ id: initialData.id, data: updatePayload });
    } else {
      await createAnnouncement.mutateAsync(payload);
    }
    router.push(`/${locale}/admin/announcements`);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="form-shell">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Title */}
        <div className="space-y-2">
            <label className="form-label">{t('fields.title')}</label>
            <Input
                {...register('title')}
                placeholder={t('fields.title')}
            />
            {errors.title && <p className="form-error">{errors.title.message}</p>}
        </div>

        {/* Title Ar */}
        <div className="space-y-2">
            <label className="form-label">{t('fields.titleAr')}</label>
            <Input
                {...register('titleAr')}
                placeholder={t('fields.titleAr')}
                dir="rtl"
            />
        </div>

        {/* Type */}
        <div className="space-y-2">
            <label className="form-label">{t('fields.type')}</label>
            <NativeSelect
                {...register('type')}
            >
                {Object.values(AnnouncementType).map((type) => (
                    <option key={type} value={type}>{t(`enums.type.${type}`)}</option>
                ))}
            </NativeSelect>
            {errors.type && <p className="form-error">{errors.type.message}</p>}
        </div>

        {/* Priority */}
        <div className="space-y-2">
            <label className="form-label">{t('fields.priority')}</label>
            <NativeSelect
                {...register('priority')}
            >
                {Object.values(PriorityLevel).map((p) => (
                    <option key={p} value={p}>{t(`enums.priority.${p}`)}</option>
                ))}
            </NativeSelect>
        </div>
      </div>

      {/* Content */}
      <div className="space-y-2">
        <label className="form-label">{t('fields.content')}</label>
        <textarea
            {...register('content')}
            rows={5}
            className="min-h-[110px] w-full rounded-xl border border-border-strong bg-surface-primary px-4 py-2.5 text-sm text-text-primary shadow-theme-xs placeholder:text-text-secondary transition-colors hover:border-primary/45 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            placeholder={t('fields.content')}
        />
        {errors.content && <p className="form-error">{errors.content.message}</p>}
      </div>
      
       {/* Content Ar */}
      <div className="space-y-2">
        <label className="form-label">{t('fields.contentAr')}</label>
        <textarea
            {...register('contentAr')}
            rows={5}
            className="min-h-[110px] w-full rounded-xl border border-border-strong bg-surface-primary px-4 py-2.5 text-sm text-text-primary shadow-theme-xs placeholder:text-text-secondary transition-colors hover:border-primary/45 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            placeholder={t('fields.contentAr')}
            dir="rtl"
        />
      </div>

      {/* File Upload Area */}
      <div className="space-y-2">
        <label className="form-label">{t('fields.attachments')}</label>
        <div
            {...getRootProps()} 
            className="border-2 border-dashed border-border-strong rounded-xl p-6 flex flex-col items-center justify-center cursor-pointer hover:bg-surface-tertiary transition-colors"
        >
            <input {...getInputProps()} />
            <UploadCloud className="mb-2 h-10 w-10 text-text-secondary" />
            <p className="text-sm text-text-secondary">Drag & drop files here, or click to select files</p>
        </div>
        {acceptedFiles.length > 0 && (
            <ul className="space-y-2 mt-2">
                {acceptedFiles.map(file => (
                    <li key={file.name} className="flex items-center text-sm text-text-secondary">
                        <span className="truncate max-w-xs">{file.name}</span>
                        <span className="ml-2 text-xs text-text-muted">({(file.size / 1024).toFixed(0)} KB)</span>
                    </li>
                ))}
            </ul>
        )}
      </div>

      <div className="form-actions">
        <Button 
            type="button" 
            variant="outline" 
            onClick={() => router.back()}
            disabled={isSubmitting}
        >
            {t('actions.cancel', { defaultMessage: 'Cancel' })}
        </Button>
        <Button 
            type="submit" 
            isLoading={isSubmitting}
        >
             {isEdit ? t('actions.edit') : t('actions.create')}
        </Button>
      </div>
    </form>
  );
};




