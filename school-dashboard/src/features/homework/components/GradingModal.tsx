/**
 * Grading Modal Component
 * 
 * Modal dialog for grading individual homework submissions.
 * Displays student work and provides grade input with feedback.
 * 
 * @component
 */

'use client';

import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { openAuthenticatedUpload } from '@/lib/api/uploads-storage';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { gradeSchema, type GradeFormData } from '../utils/validation';
import { HomeworkSubmissionEntity } from '@/types/homework';
import { Loader2, ExternalLink, FileText, Calendar } from 'lucide-react';
import { format } from 'date-fns';

interface GradingModalProps {
  isOpen: boolean;
  onClose: () => void;
  submission: HomeworkSubmissionEntity | null;
  maxMarks?: number;
  onSubmit: (data: GradeFormData) => void | Promise<void>;
  isLoading?: boolean;
}

export function GradingModal({
  isOpen,
  onClose,
  submission,
  maxMarks,
  onSubmit,
  isLoading = false,
}: GradingModalProps) {
  const t = useTranslations('homework');
  const tValidation = useTranslations('homework.validation');

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<GradeFormData>({
    resolver: zodResolver(gradeSchema((key) => tValidation(key as any), maxMarks)),
    defaultValues: {
      marksObtained: submission?.marksObtained || 0,
      feedback: submission?.feedback || '',
    },
  });

  // Reset form when submission changes
  React.useEffect(() => {
    if (submission) {
      reset({
        marksObtained: submission.marksObtained || 0,
        feedback: submission.feedback || '',
      });
    }
  }, [submission, reset]);

  const handleFormSubmit = async (data: GradeFormData) => {
    await onSubmit(data);
    onClose();
  };

  if (!submission) return null;

  const isAlreadyGraded = !!submission.gradedAt;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isAlreadyGraded ? 'View Grade' : t('actions.grade')}
          </DialogTitle>
          <DialogDescription>
            {submission.student?.user?.fullName || 'Unknown Student'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Submission Info */}
          <div className="bg-surface-secondary p-4 rounded-lg space-y-2">
            <div className="flex items-center gap-2 text-sm">
              <Calendar className="h-4 w-4 text-text-muted" />
              <span className="text-text-muted">Submitted:</span>
              <span className="font-medium">
                {submission.submittedAt
                  ? format(new Date(submission.submittedAt), 'PPP p')
                  : 'Not submitted'}
              </span>
              {submission.isLate && (
                <Badge variant="destructive" className="ml-2">
                  {t('status.late')}
                </Badge>
              )}
            </div>
          </div>

          {/* Submitted Content */}
          <div className="space-y-3">
            <h4 className="font-semibold text-text-primary">Submitted Work:</h4>

            {/* File URL */}
            {submission.submissionUrl && (
              <div className="border border-border rounded-lg p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-primary" />
                    <span className="text-sm font-medium">Submitted File</span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => submission.submissionUrl!.startsWith('upload:') ? openAuthenticatedUpload(submission.submissionUrl!.slice(7), 'homework-answer') : window.open(submission.submissionUrl!, '_blank', 'noopener,noreferrer')}
                  >
                    <ExternalLink className="h-4 w-4 mr-2" />
                    Open
                  </Button>
                </div>
              </div>
            )}

            {/* Text Answer */}
            {submission.submittedText && (
              <div className="border border-border rounded-lg p-4 bg-surface">
                <p className="text-sm text-text-secondary whitespace-pre-wrap">
                  {submission.submittedText}
                </p>
              </div>
            )}

            {!submission.submissionUrl && !submission.submittedText && (
              <p className="text-sm text-text-muted italic">
                No submission content provided
              </p>
            )}
          </div>

          {/* Grading Form */}
          <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4 pt-4 border-t">
            {/* Marks */}
            <div>
              <label className="block text-sm font-medium text-text-primary mb-2">
                {t('fields.marksObtained')} <span className="text-error-600">*</span>
                {maxMarks && (
                  <span className="text-text-muted font-normal ml-2">
                    (out of {maxMarks})
                  </span>
                )}
              </label>
              <Input
                type="number"
                {...register('marksObtained', { valueAsNumber: true })}
                placeholder="0"
                min="0"
                max={maxMarks || 1000}
                step="0.5"
                error={errors.marksObtained?.message}
                disabled={isLoading}
              />
            </div>

            {/* Feedback */}
            <div>
              <label className="block text-sm font-medium text-text-primary mb-2">
                {t('fields.feedback')}
              </label>
              <Textarea
                {...register('feedback')}
                placeholder={t('placeholders.feedback')}
                rows={4}
                error={errors.feedback?.message}
                disabled={isLoading}
              />
            </div>

            {/* Already Graded Info */}
            {isAlreadyGraded && submission.gradedAt && (
              <div className="bg-success-50 dark:bg-success-900/20 p-3 rounded-lg text-sm">
                <p className="text-success-700 dark:text-success-300">
                  Previously graded on {format(new Date(submission.gradedAt), 'PPP p')}
                  {submission.grader && ` by ${submission.grader.fullName}`}
                </p>
              </div>
            )}
          </form>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isLoading}>
            {t('actions.cancel')}
          </Button>
          <Button onClick={handleSubmit(handleFormSubmit)} disabled={isLoading}>
            {isLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            {isAlreadyGraded ? 'Update Grade' : t('actions.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
