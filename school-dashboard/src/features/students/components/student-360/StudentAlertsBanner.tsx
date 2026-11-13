'use client';

import React from 'react';
import { useLocale } from 'next-intl';
import { RiskCenterCard } from '@/components/dashboard/RiskCenterCard';
import type { StudentAlertItem } from '@/types/students';
import type { Student360TabKey } from './Student360Tabs';

interface StudentAlertsBannerProps {
  alerts: StudentAlertItem[];
  onNavigateTab: (tab: Student360TabKey) => void;
}

export function StudentAlertsBanner({
  alerts,
  onNavigateTab,
}: StudentAlertsBannerProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  if (!alerts || alerts.length === 0) return null;

  const mappedAlerts = alerts.map((alert) => ({
    id: alert.id,
    category: alert.type,
    severity: alert.severity,
    title: isAr && alert.titleAr ? alert.titleAr : alert.title,
    message: isAr && alert.messageAr ? alert.messageAr : alert.message,
    actionLabel: isAr && alert.actionLabelAr ? alert.actionLabelAr : alert.actionLabel,
    onAction: alert.actionTab
      ? () => onNavigateTab(alert.actionTab as Student360TabKey)
      : undefined,
  }));

  return (
    <RiskCenterCard
      title={isAr ? 'تنبيهات وملاحظات الطالب الحرجة' : 'Critical Student Alerts & Action Stream'}
      subtitle={isAr ? 'إجراءات ومتابعات فورية مطلوبة لضمان سلامة وتقدم الطالب' : 'Immediate operational actions required for student safety and progress'}
      alerts={mappedAlerts}
      criticalBadgeLabel={isAr ? 'حرج' : 'Critical'}
    />
  );
}

export default StudentAlertsBanner;
