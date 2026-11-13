
import React, { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { useForm, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Modal } from '@/components/ui/modal';
import Input from '@/components/form/input/InputField';
import Select from '@/components/form/Select';
import { Checkbox } from '@/components/form/Checkbox';
import Button from '@/components/ui/button/Button';
import { CalendarEventType } from '@/shared/constants/calendar-event-type.enum';
import { CreateCalendarEventDto } from '@/types/academic-calendar';

const eventSchema = (t: (key: string) => string) => z.object({
  title: z.string().trim().min(1, t('validation.required')).max(255, t('validation.titleMaxLength')),
  titleAr: z.string().trim().max(255, t('validation.titleArMaxLength')).optional(),
  description: z.string().trim().optional(),
  eventType: z.nativeEnum(CalendarEventType, {
    errorMap: () => ({ message: t('validation.required') }),
  }),
  startDate: z.string().min(1, t('validation.required')),
  endDate: z.string().optional(),
  isRecurring: z.boolean().default(false),
  recurringRule: z.string().trim().max(255, t('validation.recurringRuleMaxLength')).optional(),
  color: z
    .string()
    .trim()
    .max(50, t('validation.colorMaxLength'))
    .refine((v) => v.length === 0 || /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(v), {
      message: t('validation.colorInvalid'),
    })
    .optional(),
}).superRefine((values, ctx) => {
  if (values.endDate && values.endDate < values.startDate) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['endDate'],
      message: t('validation.endDateOnOrAfterStart'),
    });
  }
});

type EventFormValues = z.infer<ReturnType<typeof eventSchema>>;

interface EventModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateCalendarEventDto) => void;
  initialData?: any;
  initialStartDate?: string;
  isSubmitting?: boolean;
  onDelete?: () => void;
}

export const EventModal = ({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  initialStartDate,
  isSubmitting,
  onDelete,
}: EventModalProps) => {
  const t = useTranslations('calendar');
  const commonT = useTranslations('common');

  const {
    control,
    handleSubmit,
    register,
    reset,
    formState: { errors },
  } = useForm<EventFormValues>({
    resolver: zodResolver(eventSchema(t)),
    defaultValues: {
      title: '',
      titleAr: '',
      description: '',
      eventType: CalendarEventType.Event,
      startDate: '',
      endDate: '',
      isRecurring: false,
      recurringRule: '',
      color: '',
    },
  });

  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        reset({
          title: initialData.title || '',
          titleAr: initialData.titleAr || '',
          description: initialData.description || '',
          eventType: initialData.eventType || CalendarEventType.Event,
          startDate: initialData.startDate ? new Date(initialData.startDate).toISOString().split('T')[0] : '',
          endDate: initialData.endDate ? new Date(initialData.endDate).toISOString().split('T')[0] : '',
          isRecurring: initialData.isRecurring || false,
          recurringRule: initialData.recurringRule || '',
          color: initialData.color || '',
        });
      } else {
        reset({
          title: '',
          titleAr: '',
          description: '',
          eventType: CalendarEventType.Event,
          startDate: initialStartDate || '',
          endDate: '',
          isRecurring: false,
          recurringRule: '',
          color: '',
        });
      }
    }
  }, [isOpen, initialData, initialStartDate, reset]);

  const onFormSubmit = (values: EventFormValues) => {
    const payload: CreateCalendarEventDto = {
      title: values.title,
      titleAr: values.titleAr || undefined,
      description: values.description || undefined,
      eventType: values.eventType,
      startDate: values.startDate,
      endDate: values.endDate || undefined,
      isRecurring: values.isRecurring,
      recurringRule: values.recurringRule || undefined,
      color: values.color || undefined,
    };
    onSubmit(payload);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-lg p-6">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">
          {initialData ? t('actions.editEvent') : t('actions.addEvent')}
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          {initialData ? t('messages.editDescription') : t('messages.addDescription')}
        </p>
      </div>

      <form onSubmit={handleSubmit(onFormSubmit)} className="space-y-4">
        <Input
          label={t('fields.title')}
          placeholder={t('placeholders.title')}
          error={!!errors.title}
          hint={errors.title?.message}
          {...register('title')}
        />

        <Input
          label={t('fields.titleAr')}
          placeholder={t('placeholders.titleAr')}
          error={!!errors.titleAr}
          hint={errors.titleAr?.message}
          {...register('titleAr')}
        />

        <Input
          label={t('fields.description')}
          placeholder={t('placeholders.description')}
          error={!!errors.description}
          hint={errors.description?.message}
          {...register('description')}
        />

        <Controller
          name="eventType"
          control={control}
          render={({ field }) => (
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-400">
                {t('fields.type')}
              </label>
              <Select
                options={[
                  { value: CalendarEventType.Holiday, label: t('types.holiday') },
                  { value: CalendarEventType.Exam, label: t('types.exam') },
                  { value: CalendarEventType.Activity, label: t('types.activity') },
                  { value: CalendarEventType.Event, label: t('types.event') },
                  { value: CalendarEventType.Meeting, label: t('types.meeting') },
                ]}
                value={field.value}
                onChange={field.onChange}
                placeholder={t('placeholders.selectType')}
                error={errors.eventType?.message}
              />
            </div>
          )}
        />

        <div className="grid grid-cols-2 gap-4">
          <Input
            type="date"
            label={t('fields.startDate')}
            error={!!errors.startDate}
            hint={errors.startDate?.message}
            {...register('startDate')}
          />
          <Input
            type="date"
            label={t('fields.endDate')}
            error={!!errors.endDate}
            hint={errors.endDate?.message}
            {...register('endDate')}
          />
        </div>

        <Controller
          name="isRecurring"
          control={control}
          render={({ field }) => (
            <Checkbox
              id="isRecurring"
              checked={field.value}
              onChange={field.onChange}
              label={t('fields.isRecurring')}
            />
          )}
        />

        <Input
          label={t('fields.recurringRule')}
          placeholder={t('placeholders.recurringRule')}
          error={!!errors.recurringRule}
          hint={errors.recurringRule?.message}
          {...register('recurringRule')}
        />

        <Input
          label={t('fields.color')}
          placeholder={t('placeholders.color')}
          error={!!errors.color}
          hint={errors.color?.message}
          {...register('color')}
        />

        <div className="flex justify-end gap-3 mt-6">
          {initialData && onDelete && (
            <Button
              type="button"
              variant="outline"
              className="border-red-500 text-red-500 hover:bg-red-50"
              onClick={onDelete}
              disabled={isSubmitting}
            >
              {commonT('delete')}
            </Button>
          )}
          <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
            {commonT('cancel')}
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? commonT('saving') : commonT('save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
