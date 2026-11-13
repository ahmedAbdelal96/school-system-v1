/**
 * Homework Validation Schemas
 * 
 * Zod schemas for form validation with internationalized error messages.
 * These schemas ensure data integrity before API calls and provide
 * user-friendly validation feedback.
 * 
 * @module features/homework/utils/validation
 */

import { z } from 'zod';
import { optionalTrimmedString, optionalUrl } from '@/shared/forms/zod-helpers';

/**
 * Homework creation/edit validation schema
 * 
 * @param t - Translation function for error messages
 * @returns Zod schema for homework form
 */
export const homeworkSchema = (t: (key: string) => string) =>
  z.object({
    subjectId: z.string().uuid(t('validation.subjectRequired')),
    classId: z.string().uuid(t('validation.classRequired')),
    title: z
      .string()
      .min(1, t('validation.titleRequired'))
      .max(200, t('validation.titleMaxLength')),
    titleAr: optionalTrimmedString().refine(
      (value) => !value || value.length <= 200,
      t('validation.titleMaxLength'),
    ),
    description: z
      .string()
      .min(1, t('validation.descriptionRequired'))
      .max(5000, t('validation.descriptionMaxLength')),
    attachmentUrl: optionalUrl(t('validation.invalidUrl')),
    dueDate: z
      .string()
      .min(1, t('validation.dueDateRequired'))
      .refine(
        (date) => {
          const selectedDate = new Date(date);
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          return selectedDate >= today;
        },
        { message: t('validation.dueDateFuture') },
      ),
    totalMarks: z
      .number()
      .min(0, t('validation.totalMarksMin'))
      .max(1000, t('validation.totalMarksMax'))
      .optional()
      .nullable(),
  });

/**
 * Homework submission validation schema
 * 
 * At least one of submissionUrl or submittedText must be provided,
 * unless the homework is just for tracking (no actual submission required)
 * 
 * @param t - Translation function for error messages
 * @returns Zod schema for submission form
 */
export const submissionSchema = (t: (key: string) => string) =>
  z
    .object({
    submissionUrl: optionalUrl(t('validation.invalidUrl')),
    submittedText: optionalTrimmedString().refine(
      (value) => !value || value.length <= 10000,
      t('validation.submittedTextMaxLength'),
    ),
    })
    .refine(
      (data) => {
        // At least one field should have content
        return (
          (data.submissionUrl && data.submissionUrl.length > 0) ||
          (data.submittedText && data.submittedText.length > 0)
        );
      },
      {
        message: t('validation.submissionRequired'),
        path: ['submittedText'], // Show error on text field
      },
    );

/**
 * Grade submission validation schema
 * 
 * @param t - Translation function for error messages
 * @param maxMarks - Maximum marks for the homework (for validation)
 * @returns Zod schema for grading form
 */
export const gradeSchema = (t: (key: string) => string, maxMarks?: number) =>
  z.object({
    marksObtained: z
      .number()
      .min(0, t('validation.marksMin'))
      .max(maxMarks || 1000, t('validation.marksMax'))
      .refine((val) => !isNaN(val), {
        message: t('validation.marksRequired'),
      }),
    feedback: optionalTrimmedString().refine(
      (value) => !value || value.length <= 2000,
      t('validation.feedbackMaxLength'),
    ),
  });

/**
 * Bulk grade validation schema
 * 
 * @param t - Translation function for error messages
 * @returns Zod schema for bulk grading
 */
export const bulkGradeSchema = (t: (key: string) => string) =>
  z.object({
    submissions: z
      .array(
        z.object({
          submissionId: z.string().uuid(),
          marksObtained: z.number().min(0, t('validation.marksMin')),
          feedback: optionalTrimmedString().refine((value) => !value || value.length <= 2000, t('validation.feedbackMaxLength')),
        }),
      )
      .min(1, t('validation.bulkGradeMinOne')),
  });

/**
 * Type inference helpers for TypeScript
 */
export type HomeworkFormData = z.infer<ReturnType<typeof homeworkSchema>>;
export type SubmissionFormData = z.infer<ReturnType<typeof submissionSchema>>;
export type GradeFormData = z.infer<ReturnType<typeof gradeSchema>>;
export type BulkGradeFormData = z.infer<ReturnType<typeof bulkGradeSchema>>;
