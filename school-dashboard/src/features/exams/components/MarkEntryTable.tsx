'use client';

import { useMemo, useEffect } from 'react';
import { useForm, useFieldArray, useWatch, Control, UseFormRegister, FieldErrors, UseFormSetValue } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslations } from 'next-intl';
import Input from '@/components/form/input/InputField'; // Using generic Input for cell
import Button from '@/components/ui/button/Button';
import Badge from '@/components/ui/badge/Badge';
import { Loader2, Save, Download } from 'lucide-react';
import type { ExamEntity, ExamResultEntity } from '@/types/exam';
import { StudentNameWithCode } from '@/components/common/StudentNameWithCode';

// Schema generator
const createBulkResultSchema = (maxMarks: number, t: any) =>
  z.object({
    results: z.array(
      z.object({
        studentId: z.string(),
        studentName: z.string(),
        studentCode: z.string().optional(),
        rollNo: z.string().optional(),
        isAbsent: z.boolean().default(false),
        // Blank means "not entered yet" (null) — never a default zero.
        // Only an explicit absent mark or a typed 0 produces a zero.
        score: z.preprocess(
          (value) =>
            value === '' || value === null || value === undefined ? null : Number(value),
          z.number().nullable(),
        ),
        remarks: z.string().optional(),
      }).superRefine((data, ctx) => {
        if (!data.isAbsent && data.score !== null) {
            if (data.score < 0) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: t('results.validation.scoreMin'),
                    path: ['score']
                });
            }
            if (data.score > maxMarks) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: t('results.validation.scoreMax', { max: maxMarks }),
                    path: ['score']
                });
            }
        }
      })
    ),
  });

type BulkResultFormData = z.infer<ReturnType<typeof createBulkResultSchema>>;

interface Student {
  id: string;
  name: string;
  rollNo?: string;
  studentCode?: string | null;
}

interface MarkEntryTableProps {
  exam: ExamEntity;
  students: Student[];
  results: ExamResultEntity[]; // Existing results
  onSubmit: (data: any) => Promise<void>; // Relaxed type to avoid mismatch during refactor
  isSubmitting: boolean;
}

export function MarkEntryTable({
  exam,
  students,
  results,
  onSubmit,
  isSubmitting,
}: MarkEntryTableProps) {
  const t = useTranslations('exams');
  const maxMarks = exam.totalMarks;
  const passingMarks = exam.passingMarks;

  const resultSchema = useMemo(() => createBulkResultSchema(maxMarks, t), [maxMarks, t]);

  // Merge students and results
  const defaultValues = useMemo(() => {
    // Create a map for fast lookup
    const resultMap = new Map(results.map((r) => [r.studentId, r]));

    return {
      results: students.map((student) => {
        const result = resultMap.get(student.id);
        return {
          studentId: student.id,
          studentName: student.name,
          studentCode: student.studentCode || undefined,
          rollNo: student.rollNo,
          isAbsent: result?.isAbsent || false,
          score: result ? result.score : null,
          remarks: result ? result.remarks : '',
        };
      }),
    };
  }, [students, results]);

  const {
    control,
    register,
    handleSubmit,
    setValue,
    formState: { errors },
    reset,
  } = useForm<BulkResultFormData>({
    resolver: zodResolver(resultSchema),
    defaultValues,
  });

  // Reset form when defaultValues (students/results) change
  useEffect(() => {
    reset(defaultValues);
  }, [defaultValues, reset]);

  const { fields } = useFieldArray({
    control,
    name: 'results',
  });

  const handleExport = () => {
    const headers = [t('results.student'), 'ID', t('results.score'), t('results.status'), t('results.remarks')];
    const rows = fields.map(f => {
        const isPassed = !f.isAbsent && f.score !== null && f.score >= passingMarks;
        const status = f.isAbsent
          ? t('results.absent')
          : f.score === null
            ? t('results.notEntered')
            : isPassed
              ? 'Pass'
              : 'Fail';
        return [
            f.studentName,
            f.rollNo || '',
            f.isAbsent ? t('results.absent') : f.score === null ? '' : f.score,
            status,
            f.remarks || ''
        ];
    });

    const csvContent = [
        headers.join(','),
        ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${exam.name}_results.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-center bg-white p-4 rounded-lg border shadow-sm dark:bg-gray-800 dark:border-gray-700 gap-4">
        <div className="flex gap-4 text-sm">
          <div className="flex items-center gap-2">
            <span className="text-gray-500 dark:text-gray-400">{t('form.totalMarks')}:</span>
            <Badge variant="light" color="info">{maxMarks}</Badge>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-gray-500 dark:text-gray-400">{t('form.passingMarks')}:</span>
             <Badge variant="light" color="success">{passingMarks}</Badge>
          </div>
        </div>
        
        <div className="flex gap-2 w-full sm:w-auto">
            <Button variant="outline" size="sm" onClick={handleExport}>
                <Download className="w-4 h-4 mr-2" />
                {t('results.export')}
            </Button>
            <Button onClick={handleSubmit(onSubmit)} disabled={isSubmitting} size="sm" className="w-full sm:w-auto">
            {isSubmitting ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
                <Save className="w-4 h-4 mr-2" />
            )}
            {t('results.save')}
            </Button>
        </div>
      </div>

      <div className="rounded-md border bg-white dark:bg-gray-800 dark:border-gray-700 overflow-hidden shadow-sm">
        <div className="overflow-x-auto max-h-[600px]">
          <table className="w-full text-sm text-left relative">
            <thead className="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700 dark:text-gray-400 border-b sticky top-0 z-10">
              <tr>
                <th className="px-6 py-3 w-[50px]">#</th>
                <th className="px-6 py-3 min-w-[200px]">{t('results.student')}</th>
                <th className="px-6 py-3 w-[180px]">{t('results.score')}</th>
                <th className="px-6 py-3 w-[120px]">{t('results.status')}</th>
                <th className="px-6 py-3 min-w-[200px]">{t('results.remarks')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {fields.map((field, index) => (
                <MarkEntryRow 
                    key={field.id} 
                    index={index} 
                    field={field}
                    control={control} 
                    register={register}
                    setValue={setValue}
                    errors={errors}
                    passingMarks={passingMarks}
                    maxMarks={maxMarks}
                />
              ))}
              {fields.length === 0 && (
                  <tr>
                      <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                          {t('table.empty')}
                      </td>
                  </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

interface MarkEntryRowProps {
  index: number;
  field: any;
  control: Control<BulkResultFormData>;
  register: UseFormRegister<BulkResultFormData>;
  setValue: UseFormSetValue<BulkResultFormData>;
  errors: FieldErrors<BulkResultFormData>;
  passingMarks: number;
  maxMarks: number;
}

function MarkEntryRow({ index, field, control, register, setValue, errors, passingMarks, maxMarks }: MarkEntryRowProps) {
    const t = useTranslations('exams');
    // Watch both score and isAbsent
    const formValues = useWatch({
        control,
        name: `results.${index}` as any, 
        defaultValue: { score: field.score, isAbsent: field.isAbsent }
    }) as { score: number | null; isAbsent: boolean };
    
    const { score, isAbsent } = formValues || {};

    // Absent clears the score back to blank; the explicit absent mark —
    // not a typed zero — is what records the absence on save.
    useEffect(() => {
        if (isAbsent) {
            setValue(`results.${index}.score`, null);
        }
    }, [isAbsent, index, setValue]);

    const hasScore = typeof score === 'number' && !Number.isNaN(score);
    const isPassed = !isAbsent && hasScore && score >= passingMarks;
    const error = errors.results?.[index]?.score;

    return (
        <tr className={`hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors ${isAbsent ? 'bg-gray-50/50 dark:bg-gray-800/50' : 'bg-white dark:bg-gray-800'}`}>
            <td className="px-6 py-4 font-medium text-gray-900 dark:text-white">
                {index + 1}
            </td>
            <td className="px-6 py-4">
                <div className="font-medium text-text-primary">
                    <StudentNameWithCode name={field.studentName} code={field.studentCode} />
                </div>
                {field.rollNo && (
                    <div className="text-xs text-text-muted mt-0.5">
                        ID: {field.rollNo}
                    </div>
                )}
                <input 
                    type="hidden" 
                    {...register(`results.${index}.studentName`)} 
                />
                <input 
                    type="hidden" 
                    {...register(`results.${index}.studentId`)} 
                />
            </td>
            <td className="px-6 py-4">
                <div className="flex flex-col gap-2">
                    <div className="flex items-center gap-3">
                        <Input
                            type="number"
                            {...register(`results.${index}.score`)}
                            className={`w-24 transition-opacity ${error ? 'border-red-500 focus:ring-red-500' : ''}`}
                            min={0}
                            max={maxMarks}
                            placeholder="—"
                            disabled={isAbsent}
                        />
                        <div className="flex items-center gap-1.5 cursor-pointer">
                            <input
                                type="checkbox"
                                id={`absent-${index}`}
                                {...register(`results.${index}.isAbsent`)}
                                className="w-4 h-4 text-primary rounded border-gray-300 focus:ring-primary"
                            />
                            <label htmlFor={`absent-${index}`} className="text-xs text-gray-500 font-medium cursor-pointer select-none">
                                {t('results.absent')}
                            </label>
                        </div>
                    </div>
                    {error && (
                        <p className="text-xs text-red-500">{error.message}</p>
                    )}
                </div>
            </td>
            <td className="px-6 py-4">
                {isAbsent ? (
                    <Badge variant="light" color="warning">{t('results.absent')}</Badge>
                ) : !hasScore ? (
                    <Badge variant="light" color="info">{t('results.notEntered')}</Badge>
                ) : (
                    <Badge
                        variant="light"
                        color={isPassed ? 'success' : 'error'}
                    >
                        {isPassed ? 'Pass' : 'Fail'}
                    </Badge>
                )}
            </td>
            <td className="px-6 py-4">
                <Input
                    {...register(`results.${index}.remarks`)}
                    placeholder="Optional"
                    className="w-full min-w-[200px]"
                />
            </td>
        </tr>
    );
}
