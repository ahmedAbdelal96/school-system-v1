/**
 * Homework Status Badge Component
 * 
 * Displays the current status of a homework assignment with color-coded badges.
 * Status is determined by due date and submission state.
 * 
 * @component
 */

'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import { HomeworkStatus } from '@/types/homework';
import { getStatusBadgeVariant, type BadgeVariant as StatusBadgeVariant } from '@/shared/ui/status-badge';

interface HomeworkStatusBadgeProps {
  status: HomeworkStatus;
  isLate?: boolean;
  className?: string;
}

/**
 * Determine badge variant based on homework status
 */
function getStatusVariant(status: HomeworkStatus, isLate?: boolean): StatusBadgeVariant {
  if (isLate) return 'destructive';
  
  switch (status) {
    case HomeworkStatus.UPCOMING:
      return getStatusBadgeVariant('pending');
    case HomeworkStatus.OVERDUE:
      return 'destructive';
    case HomeworkStatus.COMPLETED:
      return getStatusBadgeVariant('completed');
    case HomeworkStatus.GRADED:
      return getStatusBadgeVariant('active');
    default:
      return getStatusBadgeVariant('inactive');
  }
}

export function HomeworkStatusBadge({ status, isLate, className }: HomeworkStatusBadgeProps) {
  const t = useTranslations('homework.status');
  
  const variant = getStatusVariant(status, isLate);
  const label = isLate ? t('late') : t(status);

  return (
    <Badge variant={variant} className={className}>
      {label}
    </Badge>
  );
}
