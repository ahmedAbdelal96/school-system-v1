'use client';

import React from 'react';
import { Badge } from '@/components/ui/badge';
import { getStatusBadgeVariant } from '@/shared/ui/status-badge';

interface GradeStatusBadgeProps {
  score: number;
  maxScore: number;
  gradeLabel?: string;
}

/**
 * GradeStatusBadge Component
 * Displays a colored badge based on grade percentage
 * Uses semantic colors for better UX
 */
export function GradeStatusBadge({ score, maxScore, gradeLabel }: GradeStatusBadgeProps) {
  const percentage = (score / maxScore) * 100;

  // Determine color based on percentage
  const getVariant = () => {
    if (percentage >= 90) return getStatusBadgeVariant('completed');
    if (percentage >= 80) return 'default';
    if (percentage >= 70) return getStatusBadgeVariant('pending');
    if (percentage >= 60) return getStatusBadgeVariant('inactive');
    return 'destructive';
  };

  const displayText = gradeLabel || `${score}/${maxScore}`;

  return (
    <Badge variant={getVariant()} className="font-medium">
      {displayText}
    </Badge>
  );
}
