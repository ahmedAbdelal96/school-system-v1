import { z } from 'zod';

/**
 * Validation schema for Grading Scale
 * Factory function to support i18n validation messages
 */
export const gradingScaleSchema = (t: (key: string) => string) => z.object({
  name: z.string().min(1, t('validation.required')),
  nameAr: z.string().optional(),
  description: z.string().optional(),
  isDefault: z.boolean().optional(),
  grades: z.array(z.object({
    grade: z.string().min(1, t('validation.required')),
    gradeLabel: z.string().optional(),
    gradeAr: z.string().optional(),
    minScore: z.coerce.number().min(0),
    maxScore: z.coerce.number().min(0),
    gpaValue: z.coerce.number().min(0).max(5).optional(),
    description: z.string().optional(),
    descriptionAr: z.string().optional(),
    passingGrade: z.boolean().default(false),
    order: z.coerce.number().int().optional(),
  })).min(1, t('validation.itemsRequired')),
});

export type GradingScaleFormValues = z.infer<ReturnType<typeof gradingScaleSchema>>;

/**
 * Validation schema for Grade Entry
 */
export const gradeEntrySchema = (t: (key: string) => string) => z.object({
  studentId: z.string().uuid(t('validation.studentRequired')),
  subjectId: z.string().uuid(t('validation.subjectRequired')),
  classId: z.string().uuid(),
  academicYearId: z.string().uuid(),
  gradeType: z.string().min(1, t('validation.required')),
  gradeTypeAr: z.string().optional(),
  score: z.coerce.number().min(0, t('validation.scoreMin')),
  maxScore: z.coerce.number().min(1, t('validation.maxScoreRequired')),
  gradeLabel: z.string().optional(),
  gradeLabelAr: z.string().optional(),
  gpaValue: z.coerce.number().min(0).max(5).optional(),
  remarks: z.string().optional(),
  remarksAr: z.string().optional(),
}).refine((data) => data.score <= data.maxScore, {
  message: t('validation.scoreMax'),
  path: ['score'],
});

export type GradeEntryFormValues = z.infer<ReturnType<typeof gradeEntrySchema>>;
