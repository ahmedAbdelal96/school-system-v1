'use client';

import React, { useState } from 'react';
import { ArrowRight, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Modal } from '@/components/ui/modal';
import Button from '@/components/ui/button/Button';
import NativeSelect from '@/components/ui/native-select';
import DatePicker from '@/components/ui/date-picker';
import Input from '@/components/ui/input';
import { PlacementClass, StudentEnrollmentDetails } from '@/lib/api/student-placement';

interface IndividualPlacementModalProps {
  isOpen: boolean;
  onClose: () => void;
  actionType: 'assign' | 'move' | 'remove' | null;
  enrollment: StudentEnrollmentDetails | null;
  classes: PlacementClass[];
  isSubmitting?: boolean;
  onSubmit: (data: { classId?: string; effectiveDate: string; reason?: string }) => void;
  labels?: {
    assignTitle?: string;
    moveTitle?: string;
    removeTitle?: string;
    targetClassLabel?: string;
    effectiveDateLabel?: string;
    reasonLabel?: string;
    reasonPlaceholder?: string;
    reasonRequiredError?: string;
    currentClassLabel?: string;
    newClassLabel?: string;
    unplaced?: string;
    removeWarning?: string;
    confirm?: string;
    cancel?: string;
  };
}

export function IndividualPlacementModal({
  isOpen,
  onClose,
  actionType,
  enrollment,
  classes,
  isSubmitting = false,
  onSubmit,
  labels = {},
}: IndividualPlacementModalProps) {
  const [selectedClassId, setSelectedClassId] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const {
    assignTitle = 'Assign Student to Class',
    moveTitle = 'Move Student to Another Class',
    removeTitle = 'Remove Student from Class',
    targetClassLabel = 'Target Class Section',
    effectiveDateLabel = 'Effective Date',
    reasonLabel = 'Movement Reason',
    reasonPlaceholder = 'Enter explanation for this placement change…',
    reasonRequiredError = 'A reason is required for class movements and removals.',
    currentClassLabel = 'Current Class',
    newClassLabel = 'New Class',
    unplaced = 'Pending Placement',
    removeWarning = 'Removing this student will detach them from their current class section and return their placement status to Pending.',
    confirm = 'Confirm Movement',
    cancel = 'Cancel',
  } = labels;

  if (!actionType || !enrollment) return null;

  const currentClassId = enrollment.classId;
  const currentClassName = enrollment.classes?.name || unplaced;

  // Filter available classes: for "move", exclude current class!
  const availableClasses = classes.filter((c) =>
    actionType === 'move' ? c.id !== currentClassId : true
  );

  const selectedClassObj = classes.find((c) => c.id === selectedClassId);

  // Constrain DatePicker within Academic Year dates if available
  const yearStart = enrollment.academicYears?.startDate;
  const yearEnd = enrollment.academicYears?.endDate;

  const handleFormSubmit = () => {
    setError('');

    if (actionType === 'assign' || actionType === 'move') {
      if (!selectedClassId) {
        setError('Please select a target class section.');
        return;
      }
    }

    if (actionType === 'move' || actionType === 'remove') {
      if (!reason.trim()) {
        setError(reasonRequiredError);
        return;
      }
    }

    if (!effectiveDate) {
      setError('Effective date is required.');
      return;
    }

    onSubmit({
      classId: actionType === 'remove' ? undefined : selectedClassId,
      effectiveDate,
      reason: reason.trim() || undefined,
    });
  };

  const title =
    actionType === 'assign'
      ? assignTitle
      : actionType === 'move'
      ? moveTitle
      : removeTitle;

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-md">
      <div className="space-y-5 p-1">
        <div>
          <h2 className="text-xl font-bold text-text-primary tracking-tight">{title}</h2>
          <p className="text-xs text-text-secondary mt-1">
            Student: <strong className="text-text-primary">{enrollment.students?.users?.fullName}</strong>
          </p>
        </div>

        {/* Before / After Preview Card */}
        <div className="rounded-xl border border-border-strong bg-surface-primary p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-text-secondary">
            <span>{currentClassLabel}</span>
            <span>{newClassLabel}</span>
          </div>

          <div className="flex items-center justify-between text-xs font-bold text-text-primary">
            <span className="rounded bg-surface-tertiary px-2.5 py-1.5">{currentClassName}</span>
            <ArrowRight className="h-4 w-4 text-text-secondary rtl:rotate-180" />
            <span className="rounded bg-primary/10 px-2.5 py-1.5 text-primary">
              {actionType === 'remove'
                ? unplaced
                : selectedClassObj?.name || 'Select class…'}
            </span>
          </div>
        </div>

        {actionType === 'remove' && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-300 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
            <span>{removeWarning}</span>
          </div>
        )}

        {/* Target Class Selector (For Assign & Move) */}
        {actionType !== 'remove' && (
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-primary">
              {targetClassLabel} <span className="text-error-600">*</span>
            </label>
            <NativeSelect
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
            >
              <option value="">Select target class…</option>
              {availableClasses.map((c) => (
                <option
                  key={c.id}
                  value={c.id}
                  disabled={c.maxStudents !== null && c.remainingSeats !== null && c.remainingSeats <= 0}
                >
                  {c.name} {c.maxStudents ? `(${c.occupancy}/${c.maxStudents})` : ''}
                </option>
              ))}
            </NativeSelect>
          </div>
        )}

        {/* Effective Date Picker */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-text-primary">
            {effectiveDateLabel} <span className="text-error-600">*</span>
          </label>
          <DatePicker
            value={effectiveDate}
            onChange={(val) => setEffectiveDate(val)}
            minDate={yearStart}
            maxDate={yearEnd}
            placeholder="YYYY-MM-DD"
          />
        </div>

        {/* Reason Input */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-text-primary">
            {reasonLabel}{' '}
            {(actionType === 'move' || actionType === 'remove') && (
              <span className="text-error-600">*</span>
            )}
          </label>
          <Input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={reasonPlaceholder}
          />
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700 dark:bg-red-950/30 dark:text-red-400">
            {error}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-border-light">
          <Button variant="ghost" onClick={onClose} disabled={isSubmitting}>
            {cancel}
          </Button>
          <Button
            variant={actionType === 'remove' ? 'outline' : 'primary'}
            onClick={handleFormSubmit}
            isLoading={isSubmitting}
            disabled={isSubmitting}
            startIcon={<CheckCircle2 className="h-4 w-4" />}
          >
            {confirm}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default IndividualPlacementModal;
