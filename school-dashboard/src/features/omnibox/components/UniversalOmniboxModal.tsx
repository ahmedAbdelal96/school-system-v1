'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import {
  Search,
  X,
  GraduationCap,
  Users,
  UserCheck,
  Building2,
  Receipt,
  ArrowRight,
  ArrowLeft,
  CornerDownLeft,
  Loader2,
  Compass,
  FileText,
  Calendar,
  DollarSign,
  Bus,
  Library,
  HeartPulse,
  Activity,
  MessageSquare,
  Sparkles,
} from 'lucide-react';
import { useOmniboxSearch } from '../hooks/use-omnibox';
import { OmniboxItem, OmniboxCategory } from '../types/omnibox';

interface UniversalOmniboxModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface StaticNavAction {
  id: string;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  url: string;
  category: OmniboxCategory;
  keywords: string[];
}

const STATIC_ACTIONS: StaticNavAction[] = [
  {
    id: 'nav_students_placement',
    titleAr: 'تسكين الطلاب في الفصول (Class Placement)',
    titleEn: 'Student Class Placement',
    subtitleAr: 'تسكين سريع للطلاب الجدد وغير المسكنين',
    subtitleEn: 'Bulk zero-typing placement for pending students',
    url: '/admin/students/placement',
    category: 'navigation',
    keywords: ['تسكين', 'طلاب', 'فصول', 'placement', 'students', 'classes', 'bulk'],
  },
  {
    id: 'nav_students_admission',
    titleAr: 'تسجيل وقبول طالب جديد (Admission)',
    titleEn: 'Student Admission & Registration',
    subtitleAr: 'إضافة ملف طالب واستكمال المستندات',
    subtitleEn: 'Create student and upload documents',
    url: '/admin/students/admission',
    category: 'navigation',
    keywords: ['تسجيل', 'قبول', 'طالب جديد', 'admission', 'register', 'new student'],
  },
  {
    id: 'nav_fees_finance',
    titleAr: 'إدارة المالية والرسوم والتحصيل',
    titleEn: 'Fees & Finance Management',
    subtitleAr: 'الفواتير، الأقساط، الدفعات، واليومية العامة',
    subtitleEn: 'Invoices, installments, payments, and general ledger',
    url: '/admin/fees-finance',
    category: 'navigation',
    keywords: ['رسوم', 'مالية', 'فواتير', 'دفع', 'أقساط', 'fees', 'finance', 'invoices', 'ledger'],
  },
  {
    id: 'nav_attendance',
    titleAr: 'سجلات الحضور والغياب (Attendance)',
    titleEn: 'Attendance Records & Roll-Call',
    subtitleAr: 'تسجيل ومتابعة حضور الفصول والبوابات',
    subtitleEn: 'Track classroom and gate attendance',
    url: '/admin/attendance',
    category: 'navigation',
    keywords: ['حضور', 'غياب', 'attendance', 'check-in', 'roll-call'],
  },
  {
    id: 'nav_partner_management',
    titleAr: 'إدارة الشركاء والرعاة (Partner Management)',
    titleEn: 'Partner & Sponsor Management',
    subtitleAr: 'عروض الشركاء، الاستفادات، والتسويات المالية',
    subtitleEn: 'Partner offers, redemptions, and settlements',
    url: '/admin/partner-management',
    category: 'navigation',
    keywords: ['شركاء', 'عروض', 'تسويات', 'partners', 'offers', 'settlements'],
  },
  {
    id: 'nav_complaints',
    titleAr: 'إدارة الشكاوى والمقترحات (Complaints)',
    titleEn: 'Complaints & Feedback Workspace',
    subtitleAr: 'متابعة الشكاوى والردود الرسمية والملاحظات الداخلية',
    subtitleEn: 'Manage tickets, responses, and internal notes',
    url: '/admin/complaints',
    category: 'navigation',
    keywords: ['شكاوى', 'مقترحات', 'تذاكر', 'complaints', 'feedback', 'tickets'],
  },
  {
    id: 'nav_timetables',
    titleAr: 'الجداول المدرسية (Timetables)',
    titleEn: 'Class & Teacher Timetables',
    subtitleAr: 'جداول الحصص والمعلمين والقاعات',
    subtitleEn: 'Class schedules, teacher periods, and rooms',
    url: '/admin/timetables/classes',
    category: 'navigation',
    keywords: ['جدول', 'حصص', 'مواعيد', 'timetables', 'schedules', 'classes'],
  },
  {
    id: 'nav_exams',
    titleAr: 'إدارة الامتحانات والاختبارات (Exams)',
    titleEn: 'Exams & Assessment Workspace',
    subtitleAr: 'جدولة الاختبارات ورصد الدرجات',
    subtitleEn: 'Exam scheduling and score entry',
    url: '/admin/exams',
    category: 'navigation',
    keywords: ['امتحانات', 'اختبارات', 'درجات', 'exams', 'grades', 'assessment'],
  },
  {
    id: 'nav_transport',
    titleAr: 'إدارة أسطول الحافلات والنقل (Transport)',
    titleEn: 'Transport & Bus Fleet Management',
    subtitleAr: 'خطوط السير، المشرفين، وحضور الركوب',
    subtitleEn: 'Bus routes, supervisors, and boarding logs',
    url: '/admin/transport/buses',
    category: 'navigation',
    keywords: ['باص', 'حافلات', 'نقل', 'مواصلات', 'bus', 'transport', 'routes'],
  },
  {
    id: 'nav_library',
    titleAr: 'المكتبة المدرسية واستعارة الكتب (Library)',
    titleEn: 'School Library & Book Loans',
    subtitleAr: 'فهرس الكتب وعمليات الاستعارة والإرجاع',
    subtitleEn: 'Book catalog, borrowings, and returns',
    url: '/admin/library/books',
    category: 'navigation',
    keywords: ['مكتبة', 'كتب', 'استعارة', 'library', 'books', 'borrowing'],
  },
  {
    id: 'nav_medical_records',
    titleAr: 'العيادة والسجلات الطبية (Clinic & Medical)',
    titleEn: 'Clinic & Student Medical Records',
    subtitleAr: 'الحساسيات، التطعيمات، وزيارات العيادة',
    subtitleEn: 'Allergies, vaccinations, and clinic logs',
    url: '/admin/medical-records',
    category: 'navigation',
    keywords: ['عيادة', 'طبي', 'صحة', 'حساسية', 'medical', 'clinic', 'health', 'allergies'],
  },
];

/** Index routes that do not exist as pages; land on the real list instead. */
const DEAD_URL_REDIRECTS: Record<string, string> = {
  '/admin/timetables': '/admin/timetables/classes',
  '/admin/library': '/admin/library/books',
  '/admin/transport': '/admin/transport/buses',
};

function normalizeItemUrl(url: string): string {
  return DEAD_URL_REDIRECTS[url] ?? url;
}

export function UniversalOmniboxModal({ isOpen, onClose }: UniversalOmniboxModalProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';
  const t = useTranslations('dashboard.omnibox');
  const router = useRouter();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const {
    data: serverResults,
    isLoading: isServerLoading,
    isError: isServerError,
    error: serverError,
    refetch: refetchSearch,
  } = useOmniboxSearch(query);
  const isForbidden = (serverError as { response?: { status?: number } } | null)?.response?.status === 403;

  // Focus input when modal opens
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Handle client-side matching for static navigation
  const matchingStaticActions: OmniboxItem[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return STATIC_ACTIONS.slice(0, 6).map((action) => ({
        id: action.id,
        title: isAr ? action.titleAr : action.titleEn,
        subtitle: isAr ? action.subtitleAr : action.subtitleEn,
        url: action.url,
        category: 'navigation',
        badge: isAr ? 'إجراء سريع' : 'Quick Action',
      }));
    }

    return STATIC_ACTIONS.filter((action) => {
      const matchTitle = isAr
        ? action.titleAr.toLowerCase().includes(q)
        : action.titleEn.toLowerCase().includes(q);
      const matchSubtitle = isAr
        ? action.subtitleAr.toLowerCase().includes(q)
        : action.subtitleEn.toLowerCase().includes(q);
      const matchKeywords = action.keywords.some((kw) => kw.toLowerCase().includes(q));
      return matchTitle || matchSubtitle || matchKeywords;
    }).map((action) => ({
      id: action.id,
      title: isAr ? action.titleAr : action.titleEn,
      subtitle: isAr ? action.subtitleAr : action.subtitleEn,
      url: action.url,
      category: 'navigation',
      badge: isAr ? 'انتقال' : 'Navigate',
    }));
  }, [query, isAr]);

  // Combine and flatten all items for unified keyboard navigation.
  // People first (student, parent, teacher, invoice), quick actions last;
  // with no query the quick actions are the whole list.
  const flattenedItems = useMemo<OmniboxItem[]>(() => {
    const serverItems: OmniboxItem[] = [];
    if (serverResults) {
      const categories = ['students', 'parents', 'teachers', 'invoices', 'classes'] as const;
      for (const category of categories) {
        for (const item of serverResults[category] ?? []) {
          serverItems.push({ ...item, category, url: normalizeItemUrl(item.url) });
        }
      }
    }
    return query.trim().length >= 2
      ? [...serverItems, ...matchingStaticActions]
      : [...matchingStaticActions, ...serverItems];
  }, [matchingStaticActions, serverResults, query]);

  // Reset selected index when results change
  useEffect(() => {
    setSelectedIndex(0);
  }, [flattenedItems.length]);

  // Keyboard navigation listener (ArrowUp, ArrowDown, Enter, Escape)
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < flattenedItems.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : flattenedItems.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (flattenedItems.length > 0 && flattenedItems[selectedIndex]) {
        handleSelectItem(flattenedItems[selectedIndex]);
      }
    }
  };

  const handleSelectItem = (item: OmniboxItem) => {
    onClose();
    router.push(item.url);
  };

  if (!isOpen) return null;

  const getCategoryIcon = (category: OmniboxCategory) => {
    switch (category) {
      case 'students':
        return <GraduationCap className="h-4 w-4 text-primary" />;
      case 'teachers':
        return <UserCheck className="h-4 w-4 text-emerald-500" />;
      case 'parents':
        return <Users className="h-4 w-4 text-purple-500" />;
      case 'classes':
        return <Building2 className="h-4 w-4 text-amber-500" />;
      case 'invoices':
        return <Receipt className="h-4 w-4 text-rose-500" />;
      case 'navigation':
      default:
        return <Compass className="h-4 w-4 text-sky-500" />;
    }
  };

  const getCategoryTitle = (category: OmniboxCategory) => {
    switch (category) {
      case 'students':
        return isAr ? 'الطلاب (Students)' : 'Students';
      case 'teachers':
        return isAr ? 'المعلمون والكادر (Teachers)' : 'Teachers & Staff';
      case 'parents':
        return isAr ? 'أولياء الأمور (Parents)' : 'Parents & Guardians';
      case 'classes':
        return isAr ? 'الفصول والمراحل (Classes)' : 'Classes & Sections';
      case 'invoices':
        return isAr ? 'الفواتير والمالية (Invoices)' : 'Fee Invoices';
      case 'navigation':
      default:
        return isAr ? 'الإجراءات السريعة والتنقل (Quick Actions)' : 'Quick Actions & Navigation';
    }
  };

  // Group items by category
  const groupedResults = flattenedItems.reduce<Record<OmniboxCategory, OmniboxItem[]>>(
    (acc, item) => {
      if (!acc[item.category]) acc[item.category] = [];
      acc[item.category].push(item);
      return acc;
    },
    {} as Record<OmniboxCategory, OmniboxItem[]>,
  );

  let itemCounter = -1;

  return (
    <div
      className="fixed inset-0 z-999999 flex items-start justify-center bg-slate-900/50 backdrop-blur-xs p-4 sm:p-6 md:p-12 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl transform rounded-2xl border border-border-strong bg-surface-primary shadow-2xl transition-all overflow-hidden my-auto sm:my-8"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Search Header Bar */}
        <div className="relative flex items-center border-b border-border-light px-4 py-3 sm:px-5">
          <Search className="h-5 w-5 text-text-muted shrink-0 ms-1 me-3" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isAr
                ? 'ابحث عن طالب، معلم، فصل، فاتورة، أو صفحة…'
                : 'Search students, teachers, classes, invoices, or pages…'
            }
            className="w-full bg-transparent text-sm sm:text-base text-text-primary placeholder:text-text-muted focus:outline-hidden"
          />

          {isServerLoading && (
            <Loader2 className="h-4 w-4 animate-spin text-primary ms-2 shrink-0" />
          )}

          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1 text-text-muted hover:text-text-primary transition-colors rounded-lg ms-1"
            >
              <X className="h-4 w-4" />
            </button>
          )}

          <div className="hidden sm:flex items-center gap-1 text-[11px] text-text-muted ms-3 border border-border-light rounded-md px-1.5 py-0.5 bg-surface-tertiary">
            <span>Esc</span>
          </div>
        </div>

        {/* Results Body */}
        <div ref={listRef} className="max-h-[60vh] overflow-y-auto p-2 divide-y divide-border-light/50">
          {isServerError && query.trim().length >= 2 ? (
            <div className="py-12 px-6 text-center space-y-2">
              <Sparkles className="h-8 w-8 text-text-muted mx-auto opacity-40" />
              <p className="text-xs font-semibold text-text-primary">
                {isForbidden ? t('noPermission') : t('searchError')}
              </p>
              <p className="text-[11px] text-text-secondary">
                {isForbidden ? t('noPermissionHint') : ''}
              </p>
              {!isForbidden && (
                <button
                  type="button"
                  onClick={() => void refetchSearch()}
                  className="mt-2 min-h-11 rounded-xl border border-border-light px-4 text-xs font-semibold text-text-primary transition-colors hover:bg-surface-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
                >
                  {t('retry')}
                </button>
              )}
            </div>
          ) : flattenedItems.length === 0 ? (
            <div className="py-12 px-6 text-center space-y-2">
              <Sparkles className="h-8 w-8 text-text-muted mx-auto opacity-40" />
              <p className="text-xs font-semibold text-text-primary">
                {isAr ? `لا توجد نتائج مطابقة لـ "${query}"` : `No results found for "${query}"`}
              </p>
              <p className="text-[11px] text-text-secondary">
                {isAr
                  ? 'جرب البحث باسم الطالب، كود القيد، اسم المعلم، أو رقم الفاتورة'
                  : 'Try searching by student name, code, teacher name, or invoice number'}
              </p>
            </div>
          ) : (
            (Object.keys(groupedResults) as OmniboxCategory[]).map((category) => {
              const categoryItems = groupedResults[category];
              if (!categoryItems || categoryItems.length === 0) return null;

              return (
                <div key={category} className="py-2 first:pt-1 last:pb-1">
                  <div className="px-3 py-1.5 text-[11px] font-bold text-text-muted uppercase tracking-wider flex items-center gap-1.5">
                    {getCategoryIcon(category)}
                    <span>{getCategoryTitle(category)}</span>
                  </div>

                  <div className="space-y-0.5 mt-1">
                    {categoryItems.map((item) => {
                      itemCounter++;
                      const currentItemIndex = itemCounter;
                      const isSelected = selectedIndex === currentItemIndex;

                      return (
                        <div
                          key={`${item.category}_${item.id}`}
                          onClick={() => handleSelectItem(item)}
                          onMouseEnter={() => setSelectedIndex(currentItemIndex)}
                          className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl cursor-pointer text-xs transition-colors ${
                            isSelected
                              ? 'bg-primary text-white shadow-theme-xs'
                              : 'hover:bg-surface-tertiary text-text-primary'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`p-1.5 rounded-lg shrink-0 ${
                                isSelected ? 'bg-white/20 text-white' : 'bg-surface-tertiary text-text-secondary'
                              }`}
                            >
                              {getCategoryIcon(item.category)}
                            </div>
                            <div className="min-w-0">
                              <p
                                className={`font-bold truncate ${
                                  isSelected ? 'text-white' : 'text-text-primary'
                                }`}
                              >
                                {item.title}
                              </p>
                              {item.subtitle && (
                                <p
                                  className={`text-[11px] truncate ${
                                    isSelected ? 'text-white/80' : 'text-text-secondary'
                                  }`}
                                >
                                  {item.subtitle}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {item.badge && (
                              <span
                                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                  isSelected
                                    ? 'bg-white/20 text-white'
                                    : 'bg-surface-tertiary text-text-secondary'
                                }`}
                              >
                                {item.badge}
                              </span>
                            )}
                            {isSelected && (
                              <CornerDownLeft className="h-3.5 w-3.5 text-white animate-pulse" />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Hotkeys Guide */}
        <div className="border-t border-border-light bg-surface-tertiary px-4 py-2.5 flex items-center justify-between text-[11px] text-text-secondary flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="rounded border border-border-light bg-surface-primary px-1.5 py-0.5 font-mono text-[10px] font-bold">
                ↑
              </kbd>
              <kbd className="rounded border border-border-light bg-surface-primary px-1.5 py-0.5 font-mono text-[10px] font-bold">
                ↓
              </kbd>
              <span>{isAr ? 'للتنقل' : 'to navigate'}</span>
            </span>

            <span className="flex items-center gap-1">
              <kbd className="rounded border border-border-light bg-surface-primary px-1.5 py-0.5 font-mono text-[10px] font-bold">
                ↵
              </kbd>
              <span>{isAr ? 'للاختيار' : 'to select'}</span>
            </span>
          </div>

          <div className="flex items-center gap-1 font-mono text-[10px] text-text-muted">
            <span>Smart Omnibox</span>
            <span>•</span>
            <span>v1.0</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default UniversalOmniboxModal;
