'use client';

import React from 'react';
import { useLocale } from 'next-intl';
import {
  LayoutDashboard,
  User,
  GraduationCap,
  ArrowLeftRight,
  Clock,
  BookOpen,
  CreditCard,
  Users,
  HeartPulse,
  MessageSquare,
  History,
} from 'lucide-react';

export type Student360TabKey =
  | 'overview'
  | 'profile'
  | 'academic'
  | 'placement'
  | 'attendance'
  | 'grades'
  | 'fees'
  | 'guardians'
  | 'health'
  | 'notes'
  | 'timeline';

interface Student360TabsProps {
  activeTab: Student360TabKey;
  onTabChange: (tab: Student360TabKey) => void;
  canViewFees?: boolean;
}

export function Student360Tabs({
  activeTab,
  onTabChange,
  canViewFees = true,
}: Student360TabsProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const tabs: Array<{
    key: Student360TabKey;
    labelEn: string;
    labelAr: string;
    icon: React.ReactNode;
    visible?: boolean;
  }> = [
    {
      key: 'overview',
      labelEn: 'Overview',
      labelAr: 'نظرة عامة',
      icon: <LayoutDashboard className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      key: 'profile',
      labelEn: 'Profile',
      labelAr: 'الملف الشخصي',
      icon: <User className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      key: 'academic',
      labelEn: 'Enrollment',
      labelAr: 'القيد الأكاديمي',
      icon: <GraduationCap className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      key: 'placement',
      labelEn: 'Placement',
      labelAr: 'التسكين والنقل',
      icon: <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      key: 'attendance',
      labelEn: 'Attendance',
      labelAr: 'الحضور والغياب',
      icon: <Clock className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      key: 'grades',
      labelEn: 'Grades & Exams',
      labelAr: 'الدرجات والامتحانات',
      icon: <BookOpen className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      key: 'fees',
      labelEn: 'Fees',
      labelAr: 'الحسابات والرسوم',
      icon: <CreditCard className="h-3.5 w-3.5 shrink-0" />,
      visible: canViewFees,
    },
    {
      key: 'guardians',
      labelEn: 'Guardians',
      labelAr: 'أولياء الأمور',
      icon: <Users className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      key: 'health',
      labelEn: 'Health',
      labelAr: 'الملف الطبي',
      icon: <HeartPulse className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      key: 'notes',
      labelEn: 'Notes',
      labelAr: 'الملاحظات',
      icon: <MessageSquare className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      key: 'timeline',
      labelEn: 'Activity Timeline',
      labelAr: 'سجل النشاط الزمني',
      icon: <History className="h-3.5 w-3.5 shrink-0" />,
    },
  ];

  return (
    <div className="w-full">
      <nav
        className="flex flex-wrap items-center gap-1.5 p-1 bg-surface-tertiary/70 rounded-xl border border-border-light text-xs"
        aria-label="Student 360 Tabs"
      >
        {tabs
          .filter((t) => t.visible !== false)
          .map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => onTabChange(tab.key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all ${
                  isActive
                    ? 'bg-surface-primary text-primary font-bold shadow-theme-xs border border-border-light'
                    : 'text-text-secondary hover:text-text-primary hover:bg-surface-primary/50'
                }`}
              >
                {tab.icon}
                <span className="whitespace-nowrap">{isAr ? tab.labelAr : tab.labelEn}</span>
              </button>
            );
          })}
      </nav>
    </div>
  );
}

export default Student360Tabs;
