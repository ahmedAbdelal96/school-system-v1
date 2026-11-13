'use client';

import React, { useState, useMemo } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import {
  Shield,
  FileCheck2,
  Clock,
  User,
  ArrowRight,
  Filter,
  CheckCircle2,
  AlertTriangle,
  History,
} from 'lucide-react';
import { ActivityTimeline, TimelineEventItem, TimelineCategory } from './ActivityTimeline';
import { useGovernanceEvents } from '@/lib/api/hooks/use-governance';
import type { OperationalEvent } from '@/types/governance';

interface GovernanceTimelineProps {
  entityId?: string;
  entityType?: string;
  title?: string;
  subtitle?: string;
  className?: string;
}

export function GovernanceTimeline({
  entityId,
  entityType,
  title,
  subtitle,
  className = '',
}: GovernanceTimelineProps) {
  const t = useTranslations('dashboard');
  const locale = useLocale();
  const isAr = locale === 'ar';

  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  const { data: events = [], isLoading } = useGovernanceEvents(
    entityId ? { entityId } : entityType ? { entityType } : undefined,
  );

  const categories: TimelineCategory[] = useMemo(
    () => [
      { key: 'ALL', label: isAr ? 'كافة السجلات' : 'All Events' },
      { key: 'FINANCE', label: isAr ? 'المالية' : 'Finance' },
      { key: 'STUDENT', label: isAr ? 'الطلاب' : 'Students' },
      { key: 'COMPLAINT', label: isAr ? 'الشكاوى' : 'Complaints' },
      { key: 'OPERATIONS', label: isAr ? 'العمليات' : 'Operations' },
    ],
    [isAr],
  );

  const filteredEvents = useMemo(() => {
    if (selectedCategory === 'ALL') return events;
    return events.filter(
      (e) => (e.entityType || '').toUpperCase() === selectedCategory.toUpperCase(),
    );
  }, [events, selectedCategory]);

  const timelineItems: TimelineEventItem[] = useMemo(() => {
    return filteredEvents.map((evt) => {
      let description = evt.reason || '';

      if (evt.previousState && evt.newState) {
        const prevStr = typeof evt.previousState === 'object' ? JSON.stringify(evt.previousState) : String(evt.previousState);
        const newStr = typeof evt.newState === 'object' ? JSON.stringify(evt.newState) : String(evt.newState);
        description += ` [${isAr ? 'التغيير' : 'Diff'}: ${prevStr} ➔ ${newStr}]`;
      }

      return {
        id: evt.id,
        title: `${evt.eventType.replace(/_/g, ' ')} — ${evt.entityName || evt.entityId}`,
        description,
        category: evt.entityType,
        timestamp: new Date(evt.createdAt).toLocaleString(isAr ? 'ar-SA' : 'en-US', {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
        actorName: `${evt.actorName || 'Staff'} (${evt.actorRole})`,
        severity: evt.eventType.includes('ESCALAT') ? 'WARNING' : 'SUCCESS',
      };
    });
  }, [filteredEvents, isAr]);

  return (
    <ActivityTimeline
      title={title || (isAr ? 'سجل الحوكمة والقرارات التشغيلية' : 'Operational Governance & Audit Ledger')}
      subtitle={
        subtitle ||
        (isAr
          ? 'سجل غير قابل للتعديل لكافة الإجراءات والقرارات والتصعيدات المؤسسية'
          : 'Immutable chronological trace of all operational decisions, approvals, and escalations')
      }
      events={timelineItems}
      categories={categories}
      selectedCategory={selectedCategory}
      onSelectCategory={setSelectedCategory}
      isLoading={isLoading}
      emptyMessage={
        isAr
          ? 'لا توجد أحداث حوكمة مسجلة ضمن هذا التصنيف'
          : 'Zero governance events recorded for this category'
      }
      className={className}
    />
  );
}

export default GovernanceTimeline;
