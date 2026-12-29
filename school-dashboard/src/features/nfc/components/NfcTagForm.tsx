'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import Button from '@/components/ui/button/Button';
import InputField from '@/components/form/input/InputField';
import { FormActions, FormSection, FormSectionContent, FormSectionHeader, FormSectionTitle } from '@/components/ui/form';
import { createNfcTagSchema, updateNfcTagSchema, type CreateNfcTagFormValues, type UpdateNfcTagFormValues } from '../utils/validation';
import { useCreateNfcTag, useUpdateNfcTag } from '@/lib/api/hooks/use-nfc';
import type { NfcTagEntity } from '@/types/nfc';

interface NfcTagFormProps {
  mode: 'create' | 'edit';
  initialValues?: Partial<NfcTagEntity> | null;
  tagId?: string;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export function NfcTagForm({ mode, initialValues, tagId, onSuccess, onCancel }: NfcTagFormProps) {
  const t = useTranslations('nfc');
  const common = useTranslations('common');
  const router = useRouter();
  const createMutation = useCreateNfcTag();
  const updateMutation = useUpdateNfcTag();

  const schema = mode === 'create' ? createNfcTagSchema(t) : updateNfcTagSchema(t);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateNfcTagFormValues | UpdateNfcTagFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      tagUid: initialValues?.tagUid || '',
    },
  });

  useEffect(() => {
    reset({
      tagUid: initialValues?.tagUid || '',
    });
  }, [initialValues?.tagUid, reset]);

  const onSubmit = handleSubmit(async (values) => {
    const tagUid = values.tagUid?.trim() || '';

    if (mode === 'create') {
      const response = await createMutation.mutateAsync({ tagUid });
      onSuccess?.();
      if (!onSuccess) {
        router.push(`/admin/nfc/tags/${(response as NfcTagEntity).id}`);
      }
      return;
    }

    if (!tagId) return;
    await updateMutation.mutateAsync({ id: tagId, payload: { tagUid } });
    onSuccess?.();
  });

  const submitting = isSubmitting || createMutation.isPending || updateMutation.isPending;

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <FormSection>
        <FormSectionHeader>
          <FormSectionTitle>
            {mode === 'create' ? t('form.createTitle') : t('form.editTitle')}
          </FormSectionTitle>
        </FormSectionHeader>
        <FormSectionContent>
          <InputField
            label={t('form.tagUid')}
            placeholder={t('form.tagUidPlaceholder')}
            autoFocus={mode === 'create'}
            {...register('tagUid')}
            error={Boolean(errors.tagUid)}
            hint={errors.tagUid?.message}
          />
        </FormSectionContent>
      </FormSection>

      <FormActions>
        <Button type="button" variant="outline" onClick={onCancel || (() => router.back())} disabled={submitting}>
          {common('cancel')}
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? common('saving') : mode === 'create' ? t('actions.addNew') : common('save')}
        </Button>
      </FormActions>
    </form>
  );
}

export default NfcTagForm;
