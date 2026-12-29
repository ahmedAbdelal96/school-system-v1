'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { Modal } from '@/components/ui/modal';
import Button from '@/components/ui/button/Button';
import InputField from '@/components/form/input/InputField';
import { FormActions } from '@/components/ui/form';
import { replaceNfcTagSchema, type ReplaceNfcTagFormValues } from '../utils/validation';
import { useReplaceNfcTag } from '@/lib/api/hooks/use-nfc';

interface ReplaceTagModalProps {
  isOpen: boolean;
  tagId: string;
  currentTagUid?: string;
  onClose: () => void;
  onSuccess?: () => void;
}

export function ReplaceTagModal({
  isOpen,
  tagId,
  currentTagUid,
  onClose,
  onSuccess,
}: ReplaceTagModalProps) {
  const t = useTranslations('nfc');
  const common = useTranslations('common');
  const replaceMutation = useReplaceNfcTag();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ReplaceNfcTagFormValues>({
    resolver: zodResolver(replaceNfcTagSchema(t)),
    defaultValues: { newTagUid: '' },
  });

  useEffect(() => {
    if (!isOpen) {
      reset({ newTagUid: '' });
    }
  }, [isOpen, reset]);

  const onSubmit = handleSubmit(async (values) => {
    await replaceMutation.mutateAsync({ id: tagId, payload: values });
    onClose();
    onSuccess?.();
  });

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('actions.replace')}
      closeLabel={common('actions.close')}
      className="max-w-2xl p-6"
    >
      <form onSubmit={onSubmit} className="space-y-5">
        <div className="space-y-1">
          <p className="text-sm text-text-secondary">
            {t('tags.uid')}: <span className="font-mono">{currentTagUid || tagId}</span>
          </p>
        </div>

        <InputField
          label={t('form.newTagUid')}
          placeholder={t('form.newTagUidPlaceholder')}
          {...register('newTagUid')}
          error={Boolean(errors.newTagUid)}
          hint={errors.newTagUid?.message}
        />

        <FormActions>
          <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting || replaceMutation.isPending}>
            {common('cancel')}
          </Button>
          <Button type="submit" disabled={isSubmitting || replaceMutation.isPending}>
            {isSubmitting || replaceMutation.isPending ? common('saving') : t('actions.replace')}
          </Button>
        </FormActions>
      </form>
    </Modal>
  );
}

export default ReplaceTagModal;
