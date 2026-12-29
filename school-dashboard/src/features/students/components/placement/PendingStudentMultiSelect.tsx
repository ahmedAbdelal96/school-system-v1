'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useLocale } from 'next-intl';
import { ChevronsUpDown, Check, X, Search, Users, AlertCircle } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import Button from '@/components/ui/button/Button';
import { PendingPlacementStudent, PlacementClass } from '@/lib/api/student-placement';

interface PendingStudentMultiSelectProps {
  students: PendingPlacementStudent[];
  targetClass: PlacementClass | null;
  selectedStudentIds: string[];
  onToggleStudent: (studentId: string) => void;
  onSelectAllUpToCapacity: () => void;
  onClearSelection: () => void;
  disabled?: boolean;
  isLoading?: boolean;
  labels?: {
    triggerPlaceholder?: string;
    searchPlaceholder?: string;
    selectAll?: string;
    clearSelection?: string;
    selectedText?: string;
    availableSeatsText?: string;
    seatsAfterText?: string;
    noStudentsFound?: string;
    capacityReached?: string;
  };
}

export function PendingStudentMultiSelect({
  students,
  targetClass,
  selectedStudentIds,
  onToggleStudent,
  onSelectAllUpToCapacity,
  onClearSelection,
  disabled = false,
  isLoading = false,
  labels = {},
}: PendingStudentMultiSelectProps) {
  const locale = useLocale();
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);

  const {
    triggerPlaceholder = locale === 'ar' ? 'اختر الطلاب المراد تسكينهم' : 'Select students to place',
    searchPlaceholder = locale === 'ar' ? 'ابحث باسم الطالب أو رقم القبول…' : 'Filter students by name or admission number…',
    selectAll = locale === 'ar' ? 'تحديد الكل حسب السعة' : 'Select all up to capacity',
    clearSelection = locale === 'ar' ? 'إلغاء التحديد' : 'Clear selection',
    selectedText = locale === 'ar' ? 'تم تحديد' : 'Selected',
    availableSeatsText = locale === 'ar' ? 'المقاعد المتاحة' : 'Available seats',
    seatsAfterText = locale === 'ar' ? 'المقاعد المتبقية بعد التسكين' : 'Seats after placement',
    noStudentsFound = locale === 'ar' ? 'لا يوجد طلاب مطابقون للبحث' : 'No matching pending students found',
    capacityReached = locale === 'ar' ? 'تم الوصول للحد الأقصى للسعة' : 'Target class capacity reached',
  } = labels;

  // Close popover when clicking outside
  useEffect(() => {
    const handleDocumentClick = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleDocumentClick);
    return () => document.removeEventListener('mousedown', handleDocumentClick);
  }, []);

  const remainingSeats = targetClass?.remainingSeats ?? null;
  const isClassFull = remainingSeats !== null && remainingSeats <= 0;
  const seatsAfterPlacement =
    remainingSeats !== null ? Math.max(remainingSeats - selectedStudentIds.length, 0) : null;

  // Filter students based on optional search input
  const filteredStudents = useMemo(() => {
    if (!search.trim()) return students;
    const q = search.trim().toLowerCase();
    return students.filter((st) => {
      const name = st.students?.users?.fullName?.toLowerCase() || '';
      const nameAr = st.students?.users?.nameAr?.toLowerCase() || '';
      const adm = st.students?.admissionNumber?.toLowerCase() || '';
      const code = st.students?.studentCode?.toLowerCase() || '';
      return name.includes(q) || nameAr.includes(q) || adm.includes(q) || code.includes(q);
    });
  }, [students, search]);

  // Selected student objects map for collapsed summary display
  const selectedStudentObjects = useMemo(() => {
    return students.filter((st) => selectedStudentIds.includes(st.id));
  }, [students, selectedStudentIds]);

  // Collapsed summary text representation: "Ahmed, Sara, Omar +12 more"
  const collapsedSummaryText = useMemo(() => {
    if (selectedStudentObjects.length === 0) return '';
    const names = selectedStudentObjects.map(
      (st) =>
        (locale === 'ar' && st.students?.users?.nameAr
          ? st.students.users.nameAr
          : st.students?.users?.fullName) || ''
    );

    if (names.length <= 3) {
      return names.join(', ');
    }
    const visibleNames = names.slice(0, 3).join(', ');
    const extraCount = names.length - 3;
    return `${visibleNames} +${extraCount} ${locale === 'ar' ? 'آخرين' : 'more'}`;
  }, [selectedStudentObjects, locale]);

  return (
    <div ref={rootRef} className="relative w-full space-y-2">
      {/* 1. ComboBox Trigger Button */}
      <button
        type="button"
        disabled={disabled || isLoading || isClassFull}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`flex h-12 w-full items-center justify-between rounded-xl border px-4 text-sm transition-all shadow-theme-xs ${
          disabled || isClassFull
            ? 'cursor-not-allowed border-border-light bg-surface-tertiary/60 text-text-secondary opacity-60'
            : isOpen
            ? 'border-primary ring-2 ring-primary/20 bg-surface-primary text-text-primary'
            : 'border-border-strong bg-surface-primary text-text-primary hover:border-primary/40'
        }`}
      >
        <div className="flex items-center gap-2 truncate">
          <Users className="h-4 w-4 text-primary shrink-0" />
          <span className="truncate font-semibold">
            {selectedStudentIds.length > 0
              ? `${selectedText}: ${selectedStudentIds.length} (${collapsedSummaryText})`
              : triggerPlaceholder}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {selectedStudentIds.length > 0 && (
            <span className="rounded-full bg-primary/10 text-primary px-2.5 py-0.5 text-xs font-bold">
              {selectedStudentIds.length}
            </span>
          )}
          <ChevronsUpDown className="h-4 w-4 text-text-secondary" />
        </div>
      </button>

      {/* 2. Compact Collapsed Summary Bar below ComboBox */}
      {selectedStudentIds.length > 0 && (
        <div className="flex items-center justify-between rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs text-text-primary">
          <div className="flex items-center gap-2 truncate">
            <span className="font-bold text-primary">{selectedText}:</span>
            <span className="truncate">{collapsedSummaryText}</span>
          </div>

          <button
            type="button"
            onClick={onClearSelection}
            className="text-error-600 hover:underline font-semibold shrink-0 ms-2"
          >
            {clearSelection}
          </button>
        </div>
      )}

      {/* 3. Opened Multi-Select ComboBox Popover Panel */}
      {isOpen && (
        <div className="absolute z-50 mt-1 w-full rounded-2xl border border-border-strong bg-surface-primary shadow-theme-md p-3 space-y-3">
          {/* Metrics & Control Header */}
          <div className="rounded-xl bg-surface-tertiary p-3 border border-border-light space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-light pb-2">
              <div className="flex items-center gap-3">
                <span>
                  {selectedText}: <strong className="text-primary">{selectedStudentIds.length}</strong>
                </span>
                {targetClass && (
                  <span className="border-s border-border-light ps-3">
                    {availableSeatsText}:{' '}
                    <strong className="text-text-primary">
                      {remainingSeats !== null ? remainingSeats : '∞'}
                    </strong>
                  </span>
                )}
                {seatsAfterPlacement !== null && (
                  <span className="border-s border-border-light ps-3">
                    {seatsAfterText}:{' '}
                    <strong
                      className={
                        seatsAfterPlacement <= 2
                          ? 'text-amber-600 font-bold'
                          : 'text-emerald-600 font-bold'
                      }
                    >
                      {seatsAfterPlacement}
                    </strong>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onSelectAllUpToCapacity}
                  disabled={students.length === 0 || (remainingSeats !== null && remainingSeats <= 0)}
                >
                  {selectAll}
                </Button>
                {selectedStudentIds.length > 0 && (
                  <Button variant="ghost" size="sm" onClick={onClearSelection}>
                    {clearSelection}
                  </Button>
                )}
              </div>
            </div>

            {/* Optional Quick Filter Input */}
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-text-secondary rtl:right-3 rtl:left-auto" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={searchPlaceholder}
                className="h-10 w-full rounded-xl border border-border-strong bg-surface-primary px-9 py-2 text-xs text-text-primary placeholder:text-text-secondary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-3 top-3 text-text-secondary hover:text-text-primary rtl:left-3 rtl:right-auto"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Scrollable Students List (Opening shows ALL students immediately without typing!) */}
          <div className="max-h-72 overflow-y-auto space-y-1 pr-1">
            {filteredStudents.length === 0 ? (
              <div className="p-4 text-center text-xs text-text-secondary">
                {noStudentsFound}
              </div>
            ) : (
              filteredStudents.map((st) => {
                const isSelected = selectedStudentIds.includes(st.id);
                const isReachedCapacity =
                  remainingSeats !== null &&
                  !isSelected &&
                  selectedStudentIds.length >= remainingSeats;

                return (
                  <div
                    key={st.id}
                    onClick={() => !isReachedCapacity && onToggleStudent(st.id)}
                    className={`flex items-center justify-between rounded-xl p-2.5 text-xs transition-colors ${
                      isReachedCapacity
                        ? 'opacity-50 cursor-not-allowed bg-surface-tertiary/40'
                        : isSelected
                        ? 'bg-primary/10 text-text-primary font-semibold cursor-pointer'
                        : 'hover:bg-surface-tertiary cursor-pointer text-text-primary'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={() => !isReachedCapacity && onToggleStudent(st.id)}
                        disabled={isReachedCapacity}
                      />
                      <div>
                        <span className="font-bold block">
                          {locale === 'ar' && st.students?.users?.nameAr
                            ? st.students.users.nameAr
                            : st.students?.users?.fullName}
                        </span>
                        {st.students?.studentCode && (
                          <span className="text-text-secondary text-[11px]">
                            <bdi>{st.students.studentCode}</bdi>
                          </span>
                        )}
                      </div>
                    </div>

                    {isReachedCapacity ? (
                      <span className="text-[10px] text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-full font-medium">
                        {capacityReached}
                      </span>
                    ) : st.students?.gender ? (
                      <span className="text-[11px] text-text-secondary bg-surface-tertiary px-2 py-0.5 rounded">
                        {st.students.gender}
                      </span>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default PendingStudentMultiSelect;
