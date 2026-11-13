import React from 'react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Family360Workspace } from '@/features/parents/components/family-360/Family360Workspace';

interface PageProps {
  params: Promise<{
    id: string;
    locale: string;
  }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'parents' });

  return {
    title: `Family 360 — ${t('family360.title') || 'Family Intelligence'}`,
    description: t('family360.subtitle') || 'Comprehensive household relationship and financial intelligence workspace.',
  };
}

export default async function Family360Page({ params }: PageProps) {
  const { id } = await params;
  return <Family360Workspace parentId={id} />;
}
