'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useParams, useRouter } from 'next/navigation';
import { GradingScaleList } from '@/features/grades/components/GradingScaleList';

/**
 * Grading Scales Settings Page
 * Allows admins to manage grading scales for the school
 */
export default function GradingScalesPage() {
  const t = useTranslations('grades');
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;

  const handleCreateClick = () => {
    router.push(`/${locale}/admin/grades/scales/new`);
  };

  const handleEditClick = (id: string) => {
    router.push(`/${locale}/admin/grades/scales/${id}/edit`);
  };

  return (
    <div className="container mx-auto p-6">
      <GradingScaleList onCreateClick={handleCreateClick} onEditClick={handleEditClick} />
    </div>
  );
}
