'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { useParams, useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import GradingScaleForm from './GradingScaleForm';
import { useGradingScaleDetails } from '@/lib/api/hooks/use-grades';

function unwrapData<T>(value: any): T | null {
  if (!value) return null;
  if (value.data?.data) return value.data.data as T;
  if (value.data) return value.data as T;
  return value as T;
}

export default function EditGradingScale() {
  const t = useTranslations('grades');
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  const { data, isLoading } = useGradingScaleDetails(id);

  const scale = useMemo(() => unwrapData<any>(data), [data]);

  if (isLoading) {
    return (
      <div className="flex min-h-[320px] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!scale) {
    return (
      <div className="py-12 text-center">
        <p className="text-error-600">{t('scaleForm.messages.notFound')}</p>
        <Button variant="outline" onClick={() => router.push(`/${params.locale as string}/admin/grades/scales`)} className="mt-4">
          {t('scaleForm.actions.back')}
        </Button>
      </div>
    );
  }

  return (
    <GradingScaleForm
      isEdit
      initialData={{
        id: scale.id,
        name: scale.name,
        nameAr: scale.nameAr,
        description: scale.description,
        isDefault: scale.isDefault,
      }}
    />
  );
}
