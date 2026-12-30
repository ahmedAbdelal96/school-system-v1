'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import {
  Users,
  AlertCircle,
  ChevronRight,
  Layers,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { useMe } from '@/lib/api/hooks/use-auth';
import { useAllAcademicYears } from '@/lib/api/hooks/use-academic-years';
import { useGradeLevels } from '@/lib/api/hooks/use-academic';
import {
  usePendingPlacements,
  usePlacementClasses,
  useBulkAssignStudentPlacement,
} from '@/lib/api/hooks/use-student-placement';
import {
  AcademicFilterHeader,
  ClassCapacityCard,
  BulkPlacementReviewModal,
  PendingStudentMultiSelect,
} from '@/features/students/components/placement';
import Button from '@/components/ui/button/Button';

export default function BulkPlacementWorkspacePage() {
  const t = useTranslations('studentPlacement');
  const locale = useLocale();

  const { data: me } = useMe();
  const schoolId = me?.user?.schoolId;

  // 1. Cascading Filters State (grade may be seeded from the URL by the
  // "school day" admission card)
  const searchParams = useSearchParams();
  const [selectedYearId, setSelectedYearId] = useState('');
  const [selectedGradeId, setSelectedGradeId] = useState(searchParams.get('gradeLevelId') || '');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [pendingPage, setPendingPage] = useState(1);
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [serverConflictError, setServerConflictError] = useState('');

  // 2. Data Queries
  const yearsQuery = useAllAcademicYears();
  const activeYears = useMemo(
    () => (yearsQuery.data?.data || []).filter((y) => y.status === 'active'),
    [yearsQuery.data]
  );

  const gradesQuery = useGradeLevels(schoolId);
  const gradeRows = gradesQuery.data?.data || [];

  const pendingQuery = usePendingPlacements(selectedYearId, selectedGradeId, pendingPage);
  const classesQuery = usePlacementClasses(selectedYearId, selectedGradeId);
  const bulkAssignMutation = useBulkAssignStudentPlacement();

  const pendingStudents = useMemo(() => pendingQuery.data?.data || [], [pendingQuery.data]);
  const placementClasses = useMemo(() => classesQuery.data || [], [classesQuery.data]);
  const assignedCount = placementClasses.reduce((total, item) => total + (item.occupancy || 0), 0);

  // 3. Cascading Rule Handlers
  const handleYearChange = (yearId: string) => {
    setSelectedYearId(yearId);
    setSelectedGradeId('');
    setSelectedClassId('');
    setSelectedStudentIds([]);
    setPendingPage(1);
    setServerConflictError('');
  };

  const handleGradeChange = (gradeId: string) => {
    setSelectedGradeId(gradeId);
    setSelectedClassId('');
    setSelectedStudentIds([]);
    setPendingPage(1);
    setServerConflictError('');
  };

  const handleClassSelect = (classId: string) => {
    if (selectedClassId === classId) return;
    setSelectedClassId(classId);
    setSelectedStudentIds([]);
    setServerConflictError('');
  };

  // Target class calculation
  const targetClass = useMemo(
    () => placementClasses.find((c) => c.id === selectedClassId) || null,
    [placementClasses, selectedClassId]
  );

  const remainingSeats = targetClass?.remainingSeats ?? null;
  const isClassFull = remainingSeats !== null && remainingSeats <= 0;

  // Selected Student Objects
  const selectedStudentObjects = useMemo(() => {
    return pendingStudents.filter((st) => selectedStudentIds.includes(st.id));
  }, [pendingStudents, selectedStudentIds]);

  // 4. Selection Handlers
  const handleToggleStudent = (studentId: string) => {
    if (!selectedClassId || isClassFull) return;

    if (selectedStudentIds.includes(studentId)) {
      setSelectedStudentIds((prev) => prev.filter((id) => id !== studentId));
      setServerConflictError('');
    } else {
      if (remainingSeats !== null && selectedStudentIds.length >= remainingSeats) {
        toast.warning(
          locale === 'ar'
            ? `وصلت للحد الأقصى لسعة الفصل (${remainingSeats} مقعد متبقي).`
            : `Class capacity limit reached (${remainingSeats} remaining seats).`
        );
        return;
      }
      setSelectedStudentIds((prev) => [...prev, studentId]);
      setServerConflictError('');
    }
  };

  const handleSelectAllUpToCapacity = () => {
    if (!selectedClassId || pendingStudents.length === 0 || isClassFull) return;

    if (remainingSeats === null) {
      setSelectedStudentIds(pendingStudents.map((st) => st.id));
    } else {
      const allowedCount = Math.min(pendingStudents.length, remainingSeats);
      setSelectedStudentIds(pendingStudents.slice(0, allowedCount).map((st) => st.id));
      if (pendingStudents.length > remainingSeats) {
        toast.info(
          locale === 'ar'
            ? `تم تحديد ${allowedCount} طالب حسب السعة المتاحة.`
            : `Selected ${allowedCount} students up to target section remaining capacity.`
        );
      }
    }
  };

  const handleClearSelection = () => {
    setSelectedStudentIds([]);
    setServerConflictError('');
  };

  // 5. Bulk Submission Handler
  const handleConfirmBulkPlacement = async (data: { effectiveDate?: string; reason?: string }) => {
    if (!selectedYearId || !selectedGradeId || !selectedClassId || selectedStudentIds.length === 0)
      return;

    try {
      await bulkAssignMutation.mutateAsync({
        academicYearId: selectedYearId,
        gradeLevelId: selectedGradeId,
        classId: selectedClassId,
        studentIds: selectedStudentIds,
        effectiveDate: data.effectiveDate,
        reason: data.reason,
      });

      toast.success(t('messages.bulkSuccess'));
      setIsReviewOpen(false);
      setSelectedStudentIds([]);
      setServerConflictError('');
    } catch (err: any) {
      const errorMsg = err?.response?.data?.message || t('messages.actionFailed');
      setServerConflictError(errorMsg);
      toast.error(errorMsg);
    }
  };

  const selectedYearObj = activeYears.find((y) => y.id === selectedYearId);
  const selectedGradeObj = gradeRows.find((g: any) => g.id === selectedGradeId);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Workspace Page Header */}
      <div>
        <h1 className="text-2xl md:text-3xl font-bold text-text-primary tracking-tight">
          {t('workspace.title')}
        </h1>
        <p className="text-sm text-text-secondary mt-1">{t('workspace.subtitle')}</p>
      </div>

      {/* 1. Cascading Academic Year & Grade Level Filters */}
      <AcademicFilterHeader
        years={activeYears.map((year) => ({
          ...year,
          nameAr: year.nameAr ?? undefined,
          status: year.status ?? undefined,
        }))}
        grades={gradeRows}
        selectedYearId={selectedYearId}
        selectedGradeId={selectedGradeId}
        onYearChange={handleYearChange}
        onGradeChange={handleGradeChange}
        isYearsLoading={yearsQuery.isLoading}
        isGradesLoading={gradesQuery.isLoading}
        labels={{
          yearLabel: t('workspace.selectYearPlaceholder').replace('…', ''),
          gradeLabel: t('workspace.selectGradePlaceholder').replace('…', ''),
          selectYearPlaceholder: t('workspace.selectYearPlaceholder'),
          selectGradePlaceholder: t('workspace.selectGradePlaceholder'),
        }}
      />

      {/* Differentiated Empty States */}
      {!selectedYearId && (
        <div className="rounded-2xl border border-dashed border-border-strong bg-surface-primary p-12 text-center text-text-secondary flex flex-col items-center justify-center gap-3">
          <Layers className="h-10 w-10 text-text-secondary opacity-60" />
          <p className="text-sm font-medium">
            {locale === 'ar'
              ? 'اختر العام الدراسي من الأعلى للبدء.'
              : 'Select an academic year above to get started.'}
          </p>
        </div>
      )}

      {selectedYearId && !selectedGradeId && (
        <div className="rounded-2xl border border-dashed border-border-strong bg-surface-primary p-12 text-center text-text-secondary flex flex-col items-center justify-center gap-3">
          <Layers className="h-10 w-10 text-text-secondary opacity-60" />
          <p className="text-sm font-medium">
            {locale === 'ar'
              ? 'اختر المرحلة الدراسية من الأعلى لاستعراض الطلاب وسعات الفصول.'
              : 'Select a grade level above to view pending students and class capacities.'}
          </p>
        </div>
      )}

      {/* 2. Main Workspace Layout (When Year & Grade are selected) */}
      {selectedYearId && selectedGradeId && (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Main Content Area: Student Multi-Select ComboBox */}
          <div className="lg:col-span-2 space-y-4">
            <div className="rounded-2xl border border-border-strong bg-surface-primary p-5 md:p-6 shadow-theme-xs space-y-6">
              <div className="border-b border-border-light pb-4">
                <h2 className="text-lg font-bold text-text-primary flex items-center gap-2">
                  <Users className="h-5 w-5 text-primary" />
                  <span>
                    {locale === 'ar'
                      ? 'اختيار الطلاب الجدد للتسكين'
                      : 'Pending Student Placement Selection'}
                  </span>
                </h2>
                <p className="text-xs text-text-secondary mt-1">
                  {locale === 'ar'
                    ? 'حدد الفصل من القائمة الجانبية ثم افتح قائمة الطلاب لتحديد الطلاب دون حاجة للكتابة.'
                    : 'Select a target class from the side panel, then open the ComboBox to select students without typing.'}
                </p>
              </div>

              {/* Server Conflict Error Recovery Banner */}
              {serverConflictError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700 dark:bg-red-950/30 dark:text-red-400 flex items-start gap-2.5">
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                  <div>
                    <span className="font-bold block">{t('workspace.capacityConflictTitle')}</span>
                    <span>{serverConflictError}</span>
                  </div>
                </div>
              )}

              {/* Specific Differentiated Empty States for Placement Step */}
              {!selectedClassId && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-300 flex items-center gap-3">
                  <AlertCircle className="h-5 w-5 shrink-0 text-amber-600" />
                  <span>{t('workspace.selectClassFirst')}</span>
                </div>
              )}

              {selectedClassId && isClassFull && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800 dark:bg-red-950/30 dark:text-red-300 flex items-center gap-3">
                  <Lock className="h-5 w-5 shrink-0 text-red-600" />
                  <span>
                    {locale === 'ar'
                      ? 'الفصل الدراسي المختار مكتمل السعة (0 مقعد متبقي). يرجى اختيار فصل آخر.'
                      : 'Selected class section is at maximum capacity (0 seats remaining). Please select a different section.'}
                  </span>
                </div>
              )}

              {selectedClassId && !isClassFull && pendingStudents.length === 0 && (
                <div className="rounded-xl border border-dashed border-border-strong bg-surface-tertiary/50 p-8 text-center text-xs text-text-secondary space-y-3">
                  <p>{t('workspace.noPendingStudents')}</p>
                  <p>{t('workspace.noPendingStudentsAssigned', { count: String(assignedCount) })}</p>
                  <Link
                    href={`/${locale}/admin/students/admission`}
                    className="inline-flex items-center rounded-lg bg-primary px-4 py-2 font-semibold text-white transition hover:bg-primary/90"
                  >
                    {t('workspace.openAdmission')}
                  </Link>
                </div>
              )}

              {/* Student Multi-Select ComboBox */}
              {selectedClassId && !isClassFull && pendingStudents.length > 0 && (
                <div className="space-y-4">
                  <label className="text-xs font-bold uppercase tracking-wider text-text-secondary block">
                    {locale === 'ar' ? 'قائمة الطلاب المتاحين للتسكين' : 'Eligible Pending Students'}
                  </label>

                  <PendingStudentMultiSelect
                    students={pendingStudents}
                    targetClass={targetClass}
                    selectedStudentIds={selectedStudentIds}
                    onToggleStudent={handleToggleStudent}
                    onSelectAllUpToCapacity={handleSelectAllUpToCapacity}
                    onClearSelection={handleClearSelection}
                    disabled={!selectedClassId || isClassFull}
                    isLoading={pendingQuery.isLoading}
                  />
                  {(pendingQuery.data?.meta.totalPages ?? 0) > 1 && (
                    <div className="flex items-center justify-between gap-3 border-t border-border-light pt-3 text-xs text-text-secondary">
                      <button
                        type="button"
                        className="min-h-11 rounded-lg border border-border-light px-3 font-semibold disabled:cursor-not-allowed disabled:opacity-50"
                        disabled={pendingPage <= 1 || pendingQuery.isFetching}
                        onClick={() => {
                          setPendingPage((page) => Math.max(1, page - 1));
                          setSelectedStudentIds([]);
                        }}
                      >
                        {locale === 'ar' ? 'السابق' : 'Previous'}
                      </button>
                      <span>
                        {locale === 'ar' ? 'صفحة' : 'Page'} {pendingPage}{' '}
                        {locale === 'ar' ? 'من' : 'of'} {pendingQuery.data?.meta.totalPages}
                      </span>
                      <button
                        type="button"
                        className="min-h-11 rounded-lg border border-border-light px-3 font-semibold disabled:cursor-not-allowed disabled:opacity-50"
                        disabled={!pendingQuery.data?.meta.hasNextPage || pendingQuery.isFetching}
                        onClick={() => {
                          setPendingPage((page) => page + 1);
                          setSelectedStudentIds([]);
                        }}
                      >
                        {locale === 'ar' ? 'التالي' : 'Next'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Secondary Side Panel: Target Classes Cards (1 col on desktop) */}
          <div className="lg:col-span-1 space-y-4">
            <div className="rounded-2xl border border-border-strong bg-surface-primary p-4 md:p-5 shadow-theme-xs space-y-4">
              <h2 className="text-base font-bold text-text-primary border-b border-border-light pb-3">
                {t('workspace.classesPanelTitle')}
              </h2>

              {classesQuery.isLoading ? (
                <div className="space-y-2 p-2">
                  <div className="h-20 bg-surface-tertiary rounded-xl animate-pulse" />
                  <div className="h-20 bg-surface-tertiary rounded-xl animate-pulse" />
                </div>
              ) : placementClasses.length === 0 ? (
                <div className="p-6 text-center text-xs text-text-secondary rounded-xl border border-dashed border-border-strong">
                  {locale === 'ar'
                    ? 'لا توجد فصول دراسية معرفة لهذه المرحلة.'
                    : 'No classes configured for this grade level.'}
                </div>
              ) : (
                <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
                  {placementClasses.map((cls) => (
                    <ClassCapacityCard
                      key={cls.id}
                      cls={cls}
                      isSelected={selectedClassId === cls.id}
                      onSelect={() => handleClassSelect(cls.id)}
                      labels={{
                        occupied: locale === 'ar' ? 'المشغولة' : 'Occupied',
                        seatsLeft: locale === 'ar' ? 'مقاعد متبقية' : 'seats left',
                        full: locale === 'ar' ? 'مكتمل' : 'Full',
                        unlimited: locale === 'ar' ? 'سعة غير محدودة' : 'Unlimited capacity',
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 3. Sticky Bottom Action Bar (Only visible when class and at least 1 student are selected) */}
      {selectedClassId && selectedStudentIds.length > 0 && (
        <div className="sticky bottom-0 z-10 -mx-4 -mb-4 md:-mx-6 md:-mb-6 mt-8 rounded-t-2xl border-t border-border-strong bg-surface-primary/95 backdrop-blur p-4 md:px-6 shadow-theme-sm">
          <div className="flex flex-wrap items-center justify-between gap-4 max-w-7xl mx-auto">
            <div className="flex items-center gap-4 text-xs">
              <div>
                <span className="text-text-secondary block">
                  {locale === 'ar' ? 'الطلاب المحددين' : 'Selection'}
                </span>
                <span className="font-bold text-primary text-sm">
                  {t('workspace.selectedCount', { count: String(selectedStudentIds.length) })}
                </span>
              </div>

              {targetClass && (
                <div className="border-s border-border-light ps-4">
                  <span className="text-text-secondary block">
                    {locale === 'ar' ? 'سعة الفصل المستهدف' : 'Target Section Capacity'}
                  </span>
                  <span className="font-bold text-text-primary text-sm">
                    {targetClass.occupancy} / {targetClass.maxStudents ?? '∞'}
                    {targetClass.remainingSeats !== null && (
                      <span className="ms-2 text-emerald-600 font-medium">
                        (
                        {locale === 'ar'
                          ? `متبقي ${targetClass.remainingSeats - selectedStudentIds.length} مقاعد بعد التسكين`
                          : `${targetClass.remainingSeats - selectedStudentIds.length} seats after placement`}
                        )
                      </span>
                    )}
                  </span>
                </div>
              )}
            </div>

            <Button
              variant="primary"
              disabled={selectedStudentIds.length === 0 || bulkAssignMutation.isPending}
              onClick={() => setIsReviewOpen(true)}
              endIcon={<ChevronRight className="h-4 w-4 rtl:rotate-180" />}
            >
              {t('workspace.reviewAndAssign')}
            </Button>
          </div>
        </div>
      )}

      {/* 4. Bulk Placement Confirmation Modal */}
      <BulkPlacementReviewModal
        isOpen={isReviewOpen}
        onClose={() => setIsReviewOpen(false)}
        targetClass={targetClass}
        selectedStudents={selectedStudentObjects}
        academicYearName={selectedYearObj?.name}
        gradeLevelName={selectedGradeObj?.name}
        isSubmitting={bulkAssignMutation.isPending}
        onConfirm={handleConfirmBulkPlacement}
      />
    </div>
  );
}
