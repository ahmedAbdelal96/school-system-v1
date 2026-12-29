'use client';

import React, { useState } from 'react';
import { Users, CheckCircle2, AlertTriangle, ArrowRight } from 'lucide-react';
import { Modal } from '@/components/ui/modal';
import Button from '@/components/ui/button/Button';
import DatePicker from '@/components/ui/date-picker';
import Input from '@/components/ui/input';
import { PlacementClass, PendingPlacementStudent } from '@/lib/api/student-placement';

interface BulkPlacementReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetClass: PlacementClass | null;
  selectedStudents: PendingPlacementStudent[];
  academicYearName?: string;
  gradeLevelName?: string;
  isSubmitting?: boolean;
  onConfirm: (data: { effectiveDate?: string; reason?: string }) => void;
  labels?: {
    title?: string;
    description?: string;
    targetClassLabel?: string;
    selectedCount?: string;
    occupancyBefore?: string;
    occupancyAfter?: string;
    studentListTitle?: string;
    effectiveDateLabel?: string;
    reasonLabel?: string;
    reasonPlaceholder?: string;
    cancel?: string;
    confirm?: string;
  };
}

export function BulkPlacementReviewModal({
  isOpen,
  onClose,
  targetClass,
  selectedStudents,
  academicYearName = '',
  gradeLevelName = '',
  isSubmitting = false,
  onConfirm,
  labels = {},
}: BulkPlacementReviewModalProps) {
  const [effectiveDate, setEffectiveDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [reason, setReason] = useState('');
  const [showStudentsList, setShowStudentsList] = useState(false);

  const {
    title = 'Confirm Bulk Student Placement',
    description = 'Review the placement command details before finalizing section assignments.',
    targetClassLabel = 'Target Class Section',
    selectedCount = 'Students Selected',
    occupancyBefore = 'Current Occupancy',
    occupancyAfter = 'New Occupancy After Placement',
    studentListTitle = 'Selected Students List',
    effectiveDateLabel = 'Effective Date',
    reasonLabel = 'Placement Reason (Optional)',
    reasonPlaceholder = 'e.g. Initial academic year section assignment',
    cancel = 'Cancel',
    confirm = 'Confirm Bulk Placement',
  } = labels;

  if (!targetClass || selectedStudents.length === 0) return null;

  const currentCount = targetClass.occupancy;
  const newCount = currentCount + selectedStudents.length;
  const max = targetClass.maxStudents;
  const isOverCapacity = max !== null && newCount > max;

  const handleConfirmSubmit = () => {
    onConfirm({ effectiveDate: effectiveDate || undefined, reason: reason.trim() || undefined });
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-xl">
      <div className="space-y-5 p-1">
        <div>
          <h2 className="text-xl font-bold text-text-primary tracking-tight">{title}</h2>
          <p className="text-xs text-text-secondary mt-1">{description}</p>
        </div>

        {/* Academic Context Badge */}
        <div className="rounded-xl bg-surface-tertiary p-3 border border-border-light text-xs flex items-center justify-between">
          <div>
            <span className="text-text-secondary block">Academic Context</span>
            <span className="font-bold text-text-primary">
              {academicYearName} • {gradeLevelName}
            </span>
          </div>
          <div className="text-end">
            <span className="text-text-secondary block">{targetClassLabel}</span>
            <span className="font-bold text-primary">{targetClass.name}</span>
          </div>
        </div>

        {/* Occupancy Impact Comparison Card */}
        <div className="rounded-xl border border-border-strong bg-surface-primary p-4 space-y-3">
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="p-2 rounded-lg bg-surface-tertiary">
              <span className="text-text-secondary block mb-1">{occupancyBefore}</span>
              <span className="text-base font-bold text-text-primary">
                {currentCount} {max ? `/ ${max}` : ''}
              </span>
            </div>

            <div className="p-2 rounded-lg bg-primary/10 text-primary flex flex-col justify-center items-center">
              <span className="block text-[11px] font-semibold">{selectedCount}</span>
              <span className="text-base font-bold">+{selectedStudents.length}</span>
            </div>

            <div
              className={`p-2 rounded-lg ${
                isOverCapacity
                  ? 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400'
                  : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
              }`}
            >
              <span className="block text-[11px] font-semibold mb-1">{occupancyAfter}</span>
              <span className="text-base font-bold">
                {newCount} {max ? `/ ${max}` : ''}
              </span>
            </div>
          </div>

          {isOverCapacity && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:bg-red-950/30 dark:text-red-400 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
              <span>
                Target class capacity exceeded by {newCount - max!} seats. Please reduce selected
                students.
              </span>
            </div>
          )}
        </div>

        {/* Expandable Selected Students List */}
        <div>
          <button
            type="button"
            onClick={() => setShowStudentsList(!showStudentsList)}
            className="flex items-center justify-between w-full text-xs font-semibold text-text-primary py-1 hover:text-primary"
          >
            <span>
              {studentListTitle} ({selectedStudents.length})
            </span>
            <span className="text-primary">{showStudentsList ? 'Hide' : 'View all'}</span>
          </button>

          {showStudentsList && (
            <div className="mt-2 max-h-36 overflow-y-auto rounded-xl border border-border-strong bg-surface-primary p-2 space-y-1 text-xs">
              {selectedStudents.map((st) => (
                <div key={st.id} className="flex items-center justify-between p-1.5 rounded-lg hover:bg-surface-tertiary">
                  <span className="font-semibold text-text-primary">
                    {st.students?.users?.fullName}
                  </span>
                  {st.students?.studentCode && (
                    <span className="text-text-secondary text-[11px]">
                      <bdi>{st.students.studentCode}</bdi>
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Form Inputs */}
        <div className="space-y-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-primary">
              {effectiveDateLabel}
            </label>
            <DatePicker
              value={effectiveDate}
              onChange={(val) => setEffectiveDate(val)}
              placeholder="YYYY-MM-DD"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-primary">
              {reasonLabel}
            </label>
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={reasonPlaceholder}
            />
          </div>
        </div>

        {/* Modal Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-border-light">
          <Button variant="ghost" onClick={onClose} disabled={isSubmitting}>
            {cancel}
          </Button>
          <Button
            variant="primary"
            onClick={handleConfirmSubmit}
            isLoading={isSubmitting}
            disabled={isOverCapacity || isSubmitting}
            startIcon={<CheckCircle2 className="h-4 w-4" />}
          >
            {confirm}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default BulkPlacementReviewModal;
