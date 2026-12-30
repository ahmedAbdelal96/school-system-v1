'use client';

import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, ScanLine, ShieldCheck } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import Button from '@/components/ui/button/Button';
import InputField from '@/components/form/input/InputField';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import type { ComboboxOption } from '@/components/ui/searchable-combobox';
import { Badge } from '@/components/ui/badge/Badge';
import { cafeteriaApi } from '@/lib/api/cafeteria';
import { usePosDeviceStatus, useRegisterPosDevice } from '@/lib/api/hooks/use-cafeteria';
import type { CafeteriaCheckoutFormValues } from '../utils/validation';
import { createCafeteriaCheckoutSchema, mapCafeteriaCheckoutError } from '../utils/validation';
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

/**
 * Cafeteria sale: tap the student card (keyboard-wedge reader) or pick
 * the student from a server-searched combobox. The terminal device is
 * registered once below and verified server-side on every sale — no
 * event/device/secret fields are typed per sale.
 */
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
  const scanInputRef = useRef<HTMLInputElement | null>(null);

  const deviceStatus = usePosDeviceStatus();
  const registerDevice = useRegisterPosDevice({
    suppressSuccessToast: true,
    suppressErrorToast: true,
  });
  const [newDeviceUid, setNewDeviceUid] = useState('cafeteria-pos-01');
  const [oneTimeSecret, setOneTimeSecret] = useState<string | null>(null);
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [studentLabel, setStudentLabel] = useState('');

  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    formState: { errors },
  } = useForm<CafeteriaCheckoutFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      studentId: '',
      tagUid: '',
      idempotencyKey: createCheckoutAttemptIdempotencyKey(),
    },
  });

  const studentId = useWatch({ control, name: 'studentId' });
  const tagUid = useWatch({ control, name: 'tagUid' });

  useEffect(() => {
    reset({
      studentId: '',
      tagUid: '',
      idempotencyKey: createCheckoutAttemptIdempotencyKey(),
    });
    startTransition(() => setStudentLabel(''));
    scanInputRef.current?.focus();
  }, [reset, resetKey]);

  const deviceRegistered = deviceStatus.data?.registered === true;
  const canSubmit =
    deviceRegistered &&
    cartCount > 0 &&
    Boolean(studentId?.trim()) !== Boolean(tagUid?.trim());

  const loadStudentOptions = useCallback(
    async (search: string): Promise<ComboboxOption[]> => {
      const response = await cafeteriaApi.searchPosStudents(search);
      return response.data.map((student) => ({
        value: student.id,
        label: [
          locale === 'ar' ? student.nameAr || student.fullName : student.fullName || student.nameAr,
          student.studentCode,
        ]
          .filter(Boolean)
          .join(' · '),
        description:
          (locale === 'ar'
            ? student.classNameAr || student.className
            : student.className || student.classNameAr) || undefined,
      }));
    },
    [locale],
  );

  const handleRegisterDevice = async () => {
    setRegisterError(null);
    try {
      const result = (await registerDevice.mutateAsync({
        deviceUid: newDeviceUid.trim(),
      })) as unknown as { secret: string | null };
      setOneTimeSecret(result.secret);
      await deviceStatus.refetch();
    } catch (error: unknown) {
      const status = (error as { response?: { status?: number } })?.response?.status;
      setRegisterError(
        status === 403 ? t('device.registerForbidden') : mapCafeteriaCheckoutError(error, t),
      );
    }
  };

  const { ref: tagUidRef, ...tagUidField } = register('tagUid');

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

        {deviceStatus.isLoading ? (
          <p className="text-sm text-text-secondary">{t('device.checking')}</p>
        ) : deviceStatus.isError ? (
          <div className="rounded-2xl border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700">
            {t('device.statusError')}
          </div>
        ) : !deviceRegistered ? (
          <div className="space-y-3 rounded-2xl border border-warning-300 bg-warning-50 px-4 py-4">
            <p className="flex items-start gap-2 text-sm font-medium text-warning-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              {t('device.notRegistered')}
            </p>
            <p className="text-xs text-warning-700">{t('device.registerHint')}</p>
            <InputField
              label={t('device.deviceUid')}
              placeholder="cafeteria-pos-01"
              value={newDeviceUid}
              onChange={(event) => setNewDeviceUid(event.target.value)}
            />
            {registerError ? <p className="text-sm text-error-700">{registerError}</p> : null}
            <Button
              type="button"
              className="w-full"
              isLoading={registerDevice.isPending}
              disabled={newDeviceUid.trim().length < 2}
              onClick={handleRegisterDevice}
            >
              {t('device.register')}
            </Button>
          </div>
        ) : (
          <p className="flex items-center gap-2 text-xs text-text-secondary">
            <ShieldCheck className="h-4 w-4 text-success-600" />
            {t('device.registeredAs', { deviceUid: deviceStatus.data?.deviceUid ?? '' })}
          </p>
        )}

        {oneTimeSecret ? (
          <div className="space-y-2 rounded-2xl border border-border-light bg-surface-primary px-4 py-3">
            <p className="text-sm font-medium text-text-primary">{t('device.secretOnce')}</p>
            <code dir="ltr" className="block break-all rounded-lg bg-surface-secondary px-3 py-2 text-xs">
              {oneTimeSecret}
            </code>
            <p className="text-xs text-text-secondary">{t('device.secretHint')}</p>
          </div>
        ) : null}

        <form className="space-y-4" onSubmit={handleSubmit((values) => onCheckout(values))}>
          <InputField
            label={t('checkout.scanCard')}
            placeholder={t('checkout.scanCardPlaceholder')}
            error={errors.tagUid?.message}
            autoComplete="off"
            disabled={!deviceRegistered}
            {...tagUidField}
            ref={(element: HTMLInputElement | null) => {
              tagUidRef(element);
              scanInputRef.current = element;
            }}
            onChange={(event) => {
              void tagUidField.onChange(event);
              if (event.target.value.trim()) {
                setValue('studentId', '');
                setStudentLabel('');
              }
            }}
          />

          <AsyncFilterCombobox
            label={t('checkout.orStudent')}
            value={studentId || undefined}
            valueLabel={studentLabel || undefined}
            placeholder={t('checkout.studentPlaceholder')}
            searchPlaceholder={t('checkout.studentSearchPlaceholder')}
            disabled={!deviceRegistered}
            loadOptions={loadStudentOptions}
            onChange={(value, option) => {
              setValue('studentId', value);
              setStudentLabel(option?.label ?? '');
              if (value) {
                setValue('tagUid', '');
              }
            }}
          />

          <input type="hidden" {...register('idempotencyKey')} />
          <input type="hidden" {...register('studentId')} />

          {errorMessage ? (
            <div className="rounded-2xl border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700">
              {errorMessage}
            </div>
          ) : null}

          <Button type="submit" className="w-full" isLoading={isSubmitting} disabled={!canSubmit}>
            {isSubmitting ? t('checkout.processing') : t('checkout.submit')}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export default NfcCheckoutPanel;
