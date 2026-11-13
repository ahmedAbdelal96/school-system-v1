import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ClassList } from '@/features/classes/components/ClassList';

/**
 * Classes List Page
 * Server component for SEO and metadata
 */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('classes');
  return {
    title: t('page.title'),
    description: t('page.description'),
  };
}

export default async function ClassesPage() {
  const t = await getTranslations('classes');

  return (
    <div className="p-6 space-y-6">
      {/* Client Component for interactivity */}
      <ClassList basePath="/admin" />
    </div>
  );
}
