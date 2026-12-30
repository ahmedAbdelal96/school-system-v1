import { z } from 'zod';
import { ExamType } from '@/types/exam';
import { optionalTrimmedString, optionalUuid, requiredUuid } from '@/shared/forms/zod-helpers';

/**
 * Schema factory for create exam
 * Translations passed from component
 */
export const createExamSchema = (t: (key: string) => string) => {
  return z.object({
    // Basic Info
    name: z
      .string()
      .min(3, t('validation.nameMin'))
      .max(255, t('validation.nameMax')),
    
    nameAr: optionalTrimmedString().refine(
      (value) => !value || value.length <= 255,
      t('validation.nameMax'),
    ),
    
    examType: z.nativeEnum(ExamType, {
      errorMap: () => ({ message: t('validation.examTypeRequired') }),
    }),
    
    subjectId: requiredUuid(t('validation.subjectRequired')),
    
    classId: requiredUuid(t('validation.classRequired')),
    
    academicYearId: optionalUuid(t('validation.classRequired')),
    
    // Schedule
    examDate: z
      .string()
      .refine((val) => !isNaN(Date.parse(val)), t('validation.dateInvalid')),
    
    startTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/, t('validation.timeInvalid')),
    
    endTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/, t('validation.timeInvalid')),
    
    duration: z
      .coerce
      .number()
      .min(1, t('validation.durationMin'))
      .max(480, t('validation.durationMax')),
    
    // Grading
    totalMarks: z
      .coerce
      .number()
      .min(1, t('validation.totalMarksMin'))
      .max(1000, t('validation.totalMarksMax')),
    
    passingMarks: z
      .coerce
      .number()
      .min(0, t('validation.passingMarksMin')),
    
    // Optional fields
    room: optionalTrimmedString().refine(
      (value) => !value || value.length <= 100,
      t('validation.roomMax'),
    ),
    
    instructions: z
      .string()
      .optional(),
    
    gradingScaleId: optionalUuid(t('validation.classRequired')),
  })
  .refine(
    (data) => {
      const toSeconds = (time: string) => {
        const parts = time.split(':');
        const hours = Number(parts[0] || 0);
        const minutes = Number(parts[1] || 0);
        const seconds = Number(parts[2] || 0);
        return hours * 3600 + minutes * 60 + seconds;
      };
      return toSeconds(data.endTime) > toSeconds(data.startTime);
    },
    {
      message: t('validation.endTimeAfterStartTime'),
      path: ['endTime'],
    }
  )
  .refine(
    (data) => data.passingMarks <= data.totalMarks,
    {
      message: t('validation.passingLessTotal'),
      path: ['passingMarks'],
    }
  );
};

/**
 * Schema for single result entry
 */
export const recordResultSchema = (t: (key: string, values?: any) => string, totalMarks: number) => {
  return z.object({
    studentId: requiredUuid(t('validation.studentRequired')),
    
    score: z
      .coerce
      .number()
      .min(0, t('validation.scoreMin'))
      .max(totalMarks, t('validation.scoreMax', { max: totalMarks })),
    
    remarks: optionalTrimmedString().refine(
      (value) => !value || value.length <= 500,
      t('validation.remarksMax'),
    ),
    
    remarksAr: optionalTrimmedString().refine(
      (value) => !value || value.length <= 500,
      t('validation.remarksMax'),
    ),
    
    gradingScaleId: optionalUuid(t('validation.classRequired')),
  });
};

/**
 * Schema for bulk results
 */
export const bulkResultsSchema = (t: (key: string) => string, totalMarks: number) => {
  return z.object({
    results: z
      .array(
        z.object({
          studentId: requiredUuid(t('validation.studentRequired')),
          // Blank = not entered (null), never a coerced zero.
          score: z.preprocess(
            (value) =>
              value === '' || value === null || value === undefined ? null : Number(value),
            z.number().min(0).max(totalMarks).nullable(),
          ),
          remarks: optionalTrimmedString().refine((value) => !value || value.length <= 500, t('validation.remarksMax')),
          remarksAr: optionalTrimmedString().refine((value) => !value || value.length <= 500, t('validation.remarksMax')),
        })
      )
      .min(1, t('validation.resultsRequired')),
    
    gradingScaleId: optionalUuid(t('validation.classRequired')),
  });
};

// Type inference
export type CreateExamFormData = z.infer<ReturnType<typeof createExamSchema>>;
export type RecordResultFormData = z.infer<ReturnType<typeof recordResultSchema>>;
export type BulkResultsFormData = z.infer<ReturnType<typeof bulkResultsSchema>>;
