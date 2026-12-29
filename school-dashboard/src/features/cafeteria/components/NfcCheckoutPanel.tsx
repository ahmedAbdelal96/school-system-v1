'use client';

import { useEffect, useMemo } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ScanLine, ShieldCheck } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import Button from '@/components/ui/button/Button';
import InputField from '@/components/form/input/InputField';
import { Badge } from '@/components/ui/badge/Badge';
import type { CafeteriaCheckoutFormValues } from '../utils/validation';
import { createCafeteriaCheckoutSchema } from '../utils/validation';
import { createCheckoutAttemptIdempotencyKey } from '../utils/cart';

interface NfcCheckoutPanelProps {
  cartCount: number;
  cartSubtotal: number;
  currency?: string;
  isSubmitting?: boolean;
  errorMessage?: string | null;
  resetKey?: number;
  onCheckout: (values: CafeteriaCheckoutFormValues) => Promise<void> | void;
}

export function NfcCheckoutPanel({
  cartCount,
  cartSubtotal,
  currency,
  isSubmitting = false,
  errorMessage,
  resetKey = 0,
  onCheckout,
}: NfcCheckoutPanelProps) {
  const t = useTranslations('cafeteria');
  const locale = useLocale();
  const schema = useMemo(() => createCafeteriaCheckoutSchema(t), [t]);
  const initialIdempotencyKey = useMemo(() => createCheckoutAttemptIdempotencyKey(), []);

  const {
    register,
    handleSubmit,
    getValues,
    control,
    reset,
    formState: { errors },
  } = useForm<CafeteriaCheckoutFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      eventId: '',
      deviceUid: '',
      deviceSecret: '',
      idempotencyKey: initialIdempotencyKey,
    },
  });

  const eventId = useWatch({ control, name: 'eventId' });
  const deviceUid = useWatch({ control, name: 'deviceUid' });
  const deviceSecret = useWatch({ control, name: 'deviceSecret' });

  useEffect(() => {
    const currentValues = getValues();
    reset({
      ...currentValues,
      eventId: '',
      idempotencyKey: createCheckoutAttemptIdempotencyKey(),
    });
  }, [getValues, reset, resetKey]);

  const canSubmit =
    Boolean(eventId?.trim()) &&
    Boolean(deviceUid?.trim()) &&
    Boolean(deviceSecret?.trim()) &&
    cartCount > 0;

  return (
    <Card>
      <CardHeader className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <ScanLine className="h-5 w-5" />
              {t('checkout.title')}
            </CardTitle>
            <CardDescription>{t('checkout.description')}</CardDescription>
          </div>
          <Badge variant="light">{t('checkout.itemsCount', { count: cartCount })}</Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="rounded-2xl border border-border-light bg-surface-primary p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-text-secondary">{t('checkout.estimatedSubtotal')}</span>
            <span className="text-sm font-semibold text-text-primary">
              {new Intl.NumberFormat(locale, {
                ...(currency ? { style: 'currency', currency } : {}),
                maximumFractionDigits: 2,
              }).format(cartSubtotal)}
            </span>
          </div>
          <p className="mt-2 text-xs text-text-secondary">{t('checkout.backendTotalNote')}</p>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit((values) => onCheckout(values))}>
          <InputField
            label={t('checkout.eventId')}
            placeholder={t('checkout.eventIdPlaceholder')}
            error={errors.eventId?.message}
            {...register('eventId')}
          />

          <div className="grid gap-4 md:grid-cols-2">
            <InputField
              label={t('checkout.deviceUid')}
              placeholder={t('checkout.deviceUidPlaceholder')}
              error={errors.deviceUid?.message}
              {...register('deviceUid')}
            />

            <InputField
              label={t('checkout.deviceSecret')}
              placeholder={t('checkout.deviceSecretPlaceholder')}
              type="password"
              error={errors.deviceSecret?.message}
              {...register('deviceSecret')}
            />
          </div>

          <input type="hidden" {...register('idempotencyKey')} />

          {errorMessage ? (
            <div className="rounded-2xl border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700">
              {errorMessage}
            </div>
          ) : null}

          <Button type="submit" className="w-full" isLoading={isSubmitting} disabled={!canSubmit}>
            {isSubmitting ? t('checkout.processing') : t('checkout.submit')}
          </Button>
        </form>

        <div className="flex items-center gap-2 text-xs text-text-secondary">
          <ShieldCheck className="h-4 w-4" />
          <span>{t('checkout.deviceHint')}</span>
        </div>
      </CardContent>
    </Card>
  );
}

export default NfcCheckoutPanel;
