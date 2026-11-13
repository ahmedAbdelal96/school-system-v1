import React from 'react';
import ClassDetails from '@/features/classes/components/ClassDetails';
import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'classes' });
  return {
    title: `${t('details.title')} | School Dashboard`,
  };
}

export default function ClassDetailsPage() {
  return (
    <div className="p-6">
      <ClassDetails basePath="/admin" />
    </div>
  );
}
