'use client';

import { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { EventEntity, EventType, PriorityLevel, CreateEventDto } from '@/types/events';
import Button from '@/components/ui/button/Button';
import { useDropzone } from 'react-dropzone';
import { X, UploadCloud } from 'lucide-react';
import { useEventMutations } from '@/lib/api/hooks/use-events';
import DatePicker from '@/components/form/date-picker';
import { Input } from '@/components/ui/input';
import NativeSelect from '@/components/ui/native-select';

const createSchema = (t: (key: string) => string) => {
  return z
    .object({
      title: z.string().min(3, t('validation.titleRequired')),
      titleAr: z.string().optional(),
      description: z.string().min(1, t('validation.descriptionRequired')),
      descriptionAr: z.string().optional(),
      type: z.nativeEnum(EventType, { errorMap: () => ({ message: t('validation.typeRequired') }) }),
      priority: z.nativeEnum(PriorityLevel),

      // Schedule
      startDate: z.string().min(1, t('validation.startDateRequired')),
      endDate: z.string().min(1, t('validation.endDateRequired')),
      startTime: z.string().optional(),
      endTime: z.string().optional(),

      // Location
      venue: z.string().optional(),
      address: z.string().optional(),

      // Settings
      maxAttendees: z.coerce.number().optional(),
      requireRsvp: z.boolean().optional(),
      rsvpDeadline: z.string().optional(),
      allowComments: z.boolean().optional(),
    })
    .superRefine((values, ctx) => {
      const toLocalDate = (date: string, time: string): Date | null => {
        const dt = new Date(`${date}T${time}:00`);
        return Number.isNaN(dt.getTime()) ? null : dt;
      };

      const start = toLocalDate(values.startDate, values.startTime || '09:00');
      const end = toLocalDate(values.endDate, values.endTime || '10:00');
      const now = new Date();

      if (start && end && end <= start) {
        const isEndDateBeforeStartDate = values.endDate < values.startDate;
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [isEndDateBeforeStartDate ? 'endDate' : 'endTime'],
          message: t('validation.endAfterStart'),
        });
      }

      if (start && start <= now) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['startDate'],
          message: t('validation.startInFuture'),
        });
      }

      if (values.rsvpDeadline) {
        const rsvpDeadline = toLocalDate(values.rsvpDeadline, '23:59');
        if (rsvpDeadline && start && rsvpDeadline >= start) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['rsvpDeadline'],
            message: t('validation.rsvpBeforeStart'),
          });
        }
      }
    });
};

type FormValues = z.infer<ReturnType<typeof createSchema>>;

interface EventFormProps {
  initialData?: EventEntity;
  isEdit?: boolean;
  locale: string;
  basePath?: string;
}

export const EventForm: React.FC<EventFormProps> = ({
  initialData,
  isEdit = false,
  locale,
  basePath = '/admin'
}) => {
  const t = useTranslations('events');
  const router = useRouter();
  const { createEvent, updateEvent } = useEventMutations();

  const form = useForm<FormValues>({
    resolver: zodResolver(createSchema(t)),
    defaultValues: {
      title: initialData?.title || '',
      titleAr: initialData?.titleAr || '',
      description: initialData?.description || '',
      descriptionAr: initialData?.descriptionAr || '',
      type: initialData?.type || EventType.SchoolEvent,
      priority: initialData?.priority || PriorityLevel.Medium,
      
      startDate: initialData?.startTime ? new Date(initialData.startTime).toISOString().split('T')[0] : '',
      endDate: initialData?.endTime ? new Date(initialData.endTime).toISOString().split('T')[0] : '',
      // Simple time extraction, ideally use a TimePicker or separate fields
      startTime: initialData?.startTime ? new Date(initialData.startTime).toTimeString().substring(0, 5) : '',
      endTime: initialData?.endTime ? new Date(initialData.endTime).toTimeString().substring(0, 5) : '',

      venue: initialData?.venue || '',
      address: initialData?.address || '',
      
      maxAttendees: initialData?.maxAttendees,
      requireRsvp: initialData?.requireRsvp || false,
      rsvpDeadline: initialData?.rsvpDeadline ? new Date(initialData.rsvpDeadline).toISOString().split('T')[0] : '',
      allowComments: initialData?.allowComments ?? true,
    },
  });

  const {
    register,
    handleSubmit,
    control,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = form;

  const { getRootProps, getInputProps, acceptedFiles } = useDropzone({
    maxFiles: 5,
    maxSize: 5 * 1024 * 1024, // 5MB
  });

  const onSubmit = async (data: FormValues) => {
    const buildUtcIso = (date: string, time: string): string => {
      return new Date(`${date}T${time}:00`).toISOString();
    };

    const startDateTime = buildUtcIso(data.startDate, data.startTime || '09:00');
    const endDateTime = buildUtcIso(data.endDate, data.endTime || '10:00');
    const now = new Date();

    if (new Date(endDateTime) <= new Date(startDateTime)) {
      const errorField = data.endDate < data.startDate ? 'endDate' : 'endTime';
      setError(errorField, { message: t('validation.endAfterStart') });
      return;
    }

    if (new Date(startDateTime) <= now) {
      setError('startDate', { message: t('validation.startInFuture') });
      return;
    }

    const payload: CreateEventDto = {
      type: data.type,
      priority: data.priority,
      title: data.title,
      titleAr: data.titleAr || undefined,
      description: data.description || '',
      descriptionAr: data.descriptionAr || undefined,
      schedule: {
        startDate: startDateTime,
        endDate: endDateTime,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      },
      location: {
        venue: data.venue,
        address: data.address,
      },
      targetAudience: { roles: ['student', 'teacher', 'parent'] }, // Default audience
      maxAttendees: data.maxAttendees,
      requireRsvp: data.requireRsvp,
      rsvpDeadline: data.rsvpDeadline || undefined,
      allowComments: data.allowComments,
    };
    
    if (isEdit && initialData) {
      await updateEvent.mutateAsync({ id: initialData.id, data: payload });
    } else {
      await createEvent.mutateAsync(payload);
    }
    router.push(`/${locale}${basePath}/events`);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
      {/* Basic Info Section */}
      <div className="form-section">
        <h3 className="text-lg font-semibold mb-4 text-text-primary border-b border-border-light pb-2">{t('sections.basicInfo')}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
              <label className="form-label">{t('fields.title')}</label>
              <Input
                  {...register('title')}
                  placeholder={t('fields.title')}
              />
              {errors.title && <p className="form-error">{errors.title.message}</p>}
          </div>

          <div className="space-y-2">
              <label className="form-label">{t('fields.titleAr')}</label>
              <Input
                  {...register('titleAr')}
                  placeholder={t('fields.titleAr')}
                  dir="rtl"
              />
          </div>

          <div className="space-y-2 col-span-1 md:col-span-2">
            <label className="form-label">{t('fields.description')}</label>
            <textarea
                {...register('description')}
                rows={3}
                className="min-h-[110px] w-full rounded-xl border border-border-strong bg-surface-primary px-4 py-2.5 text-sm text-text-primary shadow-theme-xs placeholder:text-text-secondary transition-colors hover:border-primary/45 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                placeholder={t('fields.description')}
            />
          </div>

          <div className="space-y-2">
              <label className="form-label">{t('fields.type')}</label>
              <NativeSelect
                  {...register('type')}
              >
                  {Object.values(EventType).map((type) => (
                      <option key={type} value={type}>{t(`enums.type.${type}`)}</option>
                  ))}
              </NativeSelect>
              {errors.type && <p className="form-error">{errors.type.message}</p>}
          </div>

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
      </div>

      {/* Schedule Section */}
      <div className="form-section">
        <h3 className="text-lg font-semibold mb-4 text-text-primary border-b border-border-light pb-2">{t('sections.schedule')}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
           <div className="space-y-2">
              <Controller
                control={control}
                name="startDate"
                render={({ field }) => (
                  <DatePicker
                    id="startDate"
                    label={t('fields.startDate')}
                    defaultDate={field.value}
                    onChange={(date) => {
                       // flatpickr returns array of dates
                       if (Array.isArray(date) && date.length > 0) {
                          const d = date[0];
                          // Adjust for timezone offset to avoid previous day issue
                          const offsetDate = new Date(d.getTime() - (d.getTimezoneOffset() * 60000));
                          field.onChange(offsetDate.toISOString().split('T')[0]);
                       }
                    }}
                  />
                )}
              />
               {errors.startDate && <p className="form-error">{errors.startDate.message}</p>}
           </div>

           <div className="space-y-2">
               <Controller
                control={control}
                name="endDate"
                render={({ field }) => (
                  <DatePicker
                    id="endDate"
                    label={t('fields.endDate')}
                    defaultDate={field.value}
                     onChange={(date) => {
                       if (Array.isArray(date) && date.length > 0) {
                          const d = date[0];
                          const offsetDate = new Date(d.getTime() - (d.getTimezoneOffset() * 60000));
                          field.onChange(offsetDate.toISOString().split('T')[0]);
                       }
                    }}
                  />
                )}
              />
               {errors.endDate && <p className="form-error">{errors.endDate.message}</p>}
           </div>
           
           <div className="space-y-2">
              <label className="form-label">{t('fields.startTime')}</label>
              <Input
                  type="time"
                  {...register('startTime')}
              />
              {errors.startTime && <p className="form-error">{errors.startTime.message}</p>}
           </div>

            <div className="space-y-2">
              <label className="form-label">{t('fields.endTime')}</label>
              <Input
                   type="time"
                  {...register('endTime')}
              />
              {errors.endTime && <p className="form-error">{errors.endTime.message}</p>}
           </div>

           <div className="space-y-2">
              <label className="form-label">{t('fields.venue')}</label>
              <Input
                  {...register('venue')}
                  placeholder={t('fields.venue')}
              />
           </div>
           
           <div className="space-y-2">
              <label className="form-label">{t('fields.address')}</label>
              <Input
                  {...register('address')}
                  placeholder={t('fields.address')}
              />
           </div>
        </div>
      </div>

       {/* Settings & RSVP Section */}
      <div className="form-section">
        <h3 className="text-lg font-semibold mb-4 text-text-primary border-b border-border-light pb-2">{t('sections.settings')}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="flex flex-col gap-4">
                 <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" {...register('requireRsvp')} className="w-4 h-4 text-primary rounded border-border-strong focus:ring-primary" />
                    <span className="text-sm text-text-secondary">{t('fields.rsvpDeadline')}</span>
                </label>
                 
                {/* RSVP Deadline - only show if requireRsvp is true */}
                {watch('requireRsvp') && (
                     <div className="space-y-2 pl-6">
                        <Controller
                            control={control}
                            name="rsvpDeadline"
                            render={({ field }) => (
                            <DatePicker
                                id="rsvpDeadline"
                                label={t('fields.rsvpDeadline')}
                                defaultDate={field.value}
                                onChange={(date) => {
                                if (Array.isArray(date) && date.length > 0) {
                                    const d = date[0];
                                    const offsetDate = new Date(d.getTime() - (d.getTimezoneOffset() * 60000));
                                    field.onChange(offsetDate.toISOString().split('T')[0]);
                                }
                                }}
                            />
                            )}
                        />
                        {errors.rsvpDeadline && <p className="form-error">{errors.rsvpDeadline.message}</p>}
                    </div>
                )}
            </div>

            <div className="space-y-2">
              <label className="form-label">{t('fields.maxAttendees')}</label>
               <Input
                  type="number"
                  {...register('maxAttendees')}
                  placeholder="0 for unlimited"
              />
           </div>
        </div>
      </div>

       {/* File Upload Area */}
      <div className="form-section space-y-2">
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
            {t('actions.cancel')}
        </Button>
        <Button 
            type="submit" 
            isLoading={isSubmitting}
        >
             {isEdit ? t('actions.save') : t('actions.create')}
        </Button>
      </div>
    </form>
  );
};





