'use client';

import { useEffect, useMemo } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import Button from '@/components/ui/button/Button';
import InputField from '@/components/form/input/InputField';
import { createTopUpIntentSchema, type CreateTopUpIntentFormValues } from '../utils/validation';

type Props = {
  onSubmit: (values: CreateTopUpIntentFormValues) => Promise<void> | void;
  isSubmitting?: boolean;
  resetKey?: number;
  currency?: string;
};

export function TopUpIntentForm({ onSubmit, isSubmitting = false, resetKey = 0, currency }: Props) {
  const t = useTranslations('walletFunding');
  const schema = useMemo(() => createTopUpIntentSchema(t), [t]);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<CreateTopUpIntentFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      amount: undefined as unknown as number,
    },
  });

  useEffect(() => {
    reset({
      amount: undefined as unknown as number,
    });
  }, [reset, resetKey]);

  return (
    <form
      className='space-y-4 rounded-2xl border border-border-light bg-surface-elevated p-5 shadow-theme-xs'
      onSubmit={handleSubmit(async (values) => onSubmit(values))}
    >
      <div>
        <h2 className='text-lg font-semibold text-text-primary'>{t('form.title')}</h2>
        <p className='mt-1 text-sm text-text-secondary'>{t('form.subtitle')}</p>
      </div>

      <div className='grid gap-4 md:grid-cols-[1fr_140px]'>
        <InputField
          type='number'
          step='0.01'
          min='0.01'
          label={t('form.amountLabel')}
          placeholder={t('form.amountPlaceholder')}
          error={errors.amount?.message}
          {...register('amount', { valueAsNumber: true })}
        />

        <div className='rounded-xl border border-border-light bg-surface-tertiary p-4'>
          <p className='text-xs font-medium uppercase tracking-wide text-text-secondary'>
            {t('form.currencyLabel')}
          </p>
          <p className='mt-2 text-base font-semibold text-text-primary'>{currency || '—'}</p>
          <p className='mt-1 text-xs text-text-secondary'>{t('form.currencyHint')}</p>
        </div>
      </div>

      <div className='flex flex-wrap items-center justify-between gap-3'>
        <p className='text-xs text-text-secondary'>{t('form.idempotencyNote')}</p>
        <Button type='submit' isLoading={isSubmitting}>
          {t('actions.createIntent')}
        </Button>
      </div>
    </form>
  );
}

export default TopUpIntentForm;
