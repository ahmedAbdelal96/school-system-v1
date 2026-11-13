'use client';

import React, { useState, useMemo } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { UserCheck, RefreshCw, LogOut, Layers, AlertCircle } from 'lucide-react';
import NativeSelect from '@/components/ui/native-select';
import Button from '@/components/ui/button/Button';
import PlacementStatusBadge from './PlacementStatusBadge';
import MovementHistoryTimeline from './MovementHistoryTimeline';
import IndividualPlacementModal from './IndividualPlacementModal';
import { useAcademicYearList } from '@/lib/api/hooks/use-academic-years';
import {
  useAssignStudentPlacement,
  useMoveStudentPlacement,
  usePlacementClasses,
  useRemoveStudentPlacement,
  useStudentEnrollment,
  useStudentPlacementHistory,
} from '@/lib/api/hooks/use-student-placement';

interface StudentPlacementPanelProps {
  studentId: string;
}

export function StudentPlacementPanel({ studentId }: StudentPlacementPanelProps) {
  const locale = useLocale();
  const t = useTranslations('studentPlacement');

  // Academic Years
  const yearsQuery = useAcademicYearList({ page: 1, limit: 100 });
  const activeYears = useMemo(
    () => (yearsQuery.data?.data || []).filter((y) => y.status === 'active'),
    [yearsQuery.data]
  );

  const [selectedYearId, setSelectedYearId] = useState<string>('');

  const effectiveYearId = selectedYearId || activeYears[0]?.id || '';

  // Enrollment & History Query
  const enrollmentQuery = useStudentEnrollment(studentId, effectiveYearId);
  const historyQuery = useStudentPlacementHistory(studentId, effectiveYearId);

  const enrollment = enrollmentQuery.data;
  const gradeLevelId = enrollment?.gradeLevelId;

  // Classes in grade level
  const classesQuery = usePlacementClasses(effectiveYearId, gradeLevelId);
  const classes = classesQuery.data || [];

  // Action Modals State
  const [modalAction, setModalAction] = useState<'assign' | 'move' | 'remove' | null>(null);

  // Mutations
  const assignMutation = useAssignStudentPlacement();
  const moveMutation = useMoveStudentPlacement();
  const removeMutation = useRemoveStudentPlacement();

  const isSubmitting =
    assignMutation.isPending || moveMutation.isPending || removeMutation.isPending;

  const handleActionSubmit = async (data: {
    classId?: string;
    effectiveDate: string;
    reason?: string;
  }) => {
    if (!effectiveYearId || !gradeLevelId) return;

    try {
      if (modalAction === 'assign') {
        await assignMutation.mutateAsync({
          academicYearId: effectiveYearId,
          gradeLevelId,
          studentId,
          classId: data.classId!,
          effectiveDate: data.effectiveDate,
          reason: data.reason,
        });
        toast.success(t('messages.assignSuccess'));
      } else if (modalAction === 'move') {
        await moveMutation.mutateAsync({
          academicYearId: effectiveYearId,
          gradeLevelId,
          studentId,
          classId: data.classId!,
          effectiveDate: data.effectiveDate,
          reason: data.reason!,
        });
        toast.success(t('messages.moveSuccess'));
      } else if (modalAction === 'remove') {
        await removeMutation.mutateAsync({
          academicYearId: effectiveYearId,
          gradeLevelId,
          studentId,
          effectiveDate: data.effectiveDate,
          reason: data.reason!,
        });
        toast.success(t('messages.removeSuccess'));
      }
      setModalAction(null);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('messages.actionFailed'));
    }
  };

  const isPendingPlacement = enrollment?.placementStatus === 'pending';
  const isAssignedPlacement = enrollment?.placementStatus === 'assigned';

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm dark:bg-gray-800 border border-gray-100 dark:border-gray-700 space-y-6">
      {/* Header & Academic Year Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border-light pb-4">
        <div>
          <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Layers className="h-5 w-5 text-primary" />
            <span>{t('profilePanel.title')}</span>
          </h3>
          <p className="text-xs text-text-secondary mt-0.5">
            {t('profilePanel.subtitle')}
          </p>
        </div>

        <div className="w-full sm:w-60">
          <NativeSelect
            value={effectiveYearId}
            onChange={(e) => setSelectedYearId(e.target.value)}
          >
            <option value="">{t('workspace.selectYearPlaceholder')}</option>
            {activeYears.map((y) => (
              <option key={y.id} value={y.id}>
                {locale === 'ar' && y.nameAr ? y.nameAr : y.name}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>

      {/* Enrollment & Placement Details */}
      {enrollmentQuery.isLoading ? (
        <div className="h-24 bg-surface-tertiary rounded-xl animate-pulse" />
      ) : enrollmentQuery.isError || !enrollment ? (
        <div className="p-6 text-center text-xs text-text-secondary rounded-xl border border-dashed border-border-strong bg-surface-primary flex flex-col items-center gap-2">
          <AlertCircle className="h-6 w-6 text-text-secondary" />
          <span>{t('profilePanel.noEnrollment')}</span>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3 bg-surface-tertiary p-4 rounded-xl border border-border-light text-xs">
            <div>
              <span className="text-text-secondary block mb-1">{t('profilePanel.gradeLabel')}</span>
              <span className="font-bold text-text-primary text-sm">
                {locale === 'ar' && enrollment.gradeLevels?.nameAr
                  ? enrollment.gradeLevels.nameAr
                  : enrollment.gradeLevels?.name}
              </span>
            </div>

            <div>
              <span className="text-text-secondary block mb-1">{t('profilePanel.currentClassLabel')}</span>
              <span className="font-bold text-primary text-sm">
                {enrollment.classes?.name || t('profilePanel.unplaced')}
              </span>
            </div>

            <div>
              <span className="text-text-secondary block mb-1">{t('profilePanel.statusLabel')}</span>
              <PlacementStatusBadge status={enrollment.placementStatus} />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {isPendingPlacement && (
              <Button
                variant="primary"
                onClick={() => setModalAction('assign')}
                startIcon={<UserCheck className="h-4 w-4" />}
              >
                {t('actions.assign')}
              </Button>
            )}

            {isAssignedPlacement && (
              <>
                <Button
                  variant="outline"
                  onClick={() => setModalAction('move')}
                  startIcon={<RefreshCw className="h-4 w-4" />}
                >
                  {t('actions.move')}
                </Button>

                <Button
                  variant="outline"
                  onClick={() => setModalAction('remove')}
                  className="text-red-600 hover:bg-red-50 hover:border-red-200 dark:hover:bg-red-950/20"
                  startIcon={<LogOut className="h-4 w-4" />}
                >
                  {t('actions.remove')}
                </Button>
              </>
            )}
          </div>

          {/* Movement History Timeline */}
          <div className="pt-4 border-t border-border-light space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-text-secondary">
              {t('profilePanel.historyTitle')}
            </h4>
            <MovementHistoryTimeline
              history={historyQuery.data || []}
              isLoading={historyQuery.isLoading}
            />
          </div>
        </div>
      )}

      {/* Action Modal */}
      <IndividualPlacementModal
        key={`${modalAction || 'closed'}-${enrollment?.id || 'none'}`}
        isOpen={Boolean(modalAction)}
        onClose={() => setModalAction(null)}
        actionType={modalAction}
        enrollment={enrollment || null}
        classes={classes}
        isSubmitting={isSubmitting}
        onSubmit={handleActionSubmit}
      />
    </div>
  );
}

export default StudentPlacementPanel;
