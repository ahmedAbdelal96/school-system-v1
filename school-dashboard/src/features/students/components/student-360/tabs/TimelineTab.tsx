'use client';

import React, { useState } from 'react';
import { useLocale } from 'next-intl';
import { useStudentTimeline } from '@/lib/api/hooks/use-students';
import { ActivityTimeline } from '@/components/dashboard/ActivityTimeline';
import type { StudentTimelineItem } from '@/types/students';

interface TimelineTabProps {
  studentId: string;
}

export function TimelineTab({ studentId }: TimelineTabProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  const { data, isLoading, isError } = useStudentTimeline(studentId, {
    category: selectedCategory === 'ALL' ? undefined : selectedCategory,
    limit: 50,
  });

  const categories = [
    { key: 'ALL', label: isAr ? 'جميع الأحداث' : 'All Events' },
    { key: 'ACADEMIC', label: isAr ? 'الدرجات والأكاديميا' : 'Academic & Grades' },
    { key: 'ATTENDANCE', label: isAr ? 'الحضور والغياب' : 'Attendance' },
    { key: 'FINANCE', label: isAr ? 'الرسوم والفواتير' : 'Financial Fees' },
    { key: 'HEALTH', label: isAr ? 'السجل الطبي' : 'Medical & Clinic' },
    { key: 'BEHAVIOR', label: isAr ? 'ملاحظات المعلمين' : 'Teacher Notes' },
    { key: 'ADMINISTRATIVE', label: isAr ? 'القبول والتسكين' : 'Admissions & Placement' },
  ];

  const mappedEvents = (data?.items || []).map((event: StudentTimelineItem) => {
    const formattedDate = new Date(event.timestamp).toLocaleDateString(
      isAr ? 'ar-SA' : 'en-US',
      {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }
    );

    return {
      id: event.id,
      title: isAr && event.titleAr ? event.titleAr : event.title,
      description: isAr && event.descriptionAr ? event.descriptionAr : event.description,
      category: event.category,
      timestamp: formattedDate,
      actorName: event.metadata?.actorName || event.metadata?.recordedBy,
      severity: event.severity,
      metadata: event.metadata,
    };
  });

  return (
    <ActivityTimeline
      title={isAr ? 'سجل أنشطة الطالب الشامل' : 'Comprehensive Student Activity Stream'}
      subtitle={
        isAr
          ? 'عرض تسلسلي لكافة الحركات والتقييمات والسجلات المسجلة'
          : 'Chronological stream of all evaluations, events, and records'
      }
      events={mappedEvents}
      categories={categories}
      selectedCategory={selectedCategory}
      onSelectCategory={setSelectedCategory}
      isLoading={isLoading}
      emptyMessage={
        isAr
          ? 'لا توجد أحداث مسجلة في هذا التصنيف حاليًا'
          : 'No recorded activity found in this category'
      }
    />
  );
}

export default TimelineTab;
