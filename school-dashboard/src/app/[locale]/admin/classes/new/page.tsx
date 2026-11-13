import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ClassForm } from '@/features/classes/components/ClassForm';

/**
 * Create Class Page
 * Server component for SEO and metadata
 */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('classes');
  return {
    title: t('form.createTitle'),
    description: t('form.createDescription'),
  };
}

export default async function NewClassPage() {
  const t = await getTranslations('classes');

  return (
    <div className="p-6 space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-text-primary">
          {t('form.createTitle')}
        </h1>
        <p className="text-sm text-text-secondary mt-1">
          {t('form.createDescription')}
        </p>
      </div>

      {/* Class Form */}
      <ClassForm mode="create" basePath="/admin" />
    </div>
  );
}
