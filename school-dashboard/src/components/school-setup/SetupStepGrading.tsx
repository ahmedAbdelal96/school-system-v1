'use client';

import React, { useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CheckCircle2, ExternalLink, Sparkles, PlusCircle } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import { gradesApi } from '@/lib/api/grades';
import { schoolSetupKeys } from '@/lib/api/hooks/use-school-setup';

interface SetupStepGradingProps {
  schoolId: string;
  counts?: Record<string, number>;
  isValid: boolean;
}

const TEMPLATES = [
  {
    id: 'percentage',
    key: 'template100',
    name: '100-Point Percentage Scale',
    nameAr: 'سلّم النسبة المئوية (100 درجة)',
    grades: [
      { grade: 'A', gradeAr: 'ممتاز', minScore: 90, maxScore: 100, gpaValue: 4.0, passingGrade: true, order: 1 },
      { grade: 'B', gradeAr: 'جيد جداً', minScore: 80, maxScore: 89, gpaValue: 3.0, passingGrade: true, order: 2 },
      { grade: 'C', gradeAr: 'جيد', minScore: 70, maxScore: 79, gpaValue: 2.0, passingGrade: true, order: 3 },
      { grade: 'D', gradeAr: 'مقبول', minScore: 60, maxScore: 69, gpaValue: 1.0, passingGrade: true, order: 4 },
      { grade: 'F', gradeAr: 'راسب', minScore: 0, maxScore: 59, gpaValue: 0.0, passingGrade: false, order: 5 },
    ],
  },
  {
    id: 'letter',
    key: 'templateLetter',
    name: 'Standard Letter Scale (A+ to F)',
    nameAr: 'سلّم التقديرات القياسي (A+ إلى F)',
    grades: [
      { grade: 'A+', gradeAr: 'ممتاز مرتفع', minScore: 95, maxScore: 100, gpaValue: 4.0, passingGrade: true, order: 1 },
      { grade: 'A', gradeAr: 'ممتاز', minScore: 90, maxScore: 94, gpaValue: 3.75, passingGrade: true, order: 2 },
      { grade: 'B+', gradeAr: 'جيد جداً مرتفع', minScore: 85, maxScore: 89, gpaValue: 3.5, passingGrade: true, order: 3 },
      { grade: 'B', gradeAr: 'جيد جداً', minScore: 80, maxScore: 84, gpaValue: 3.0, passingGrade: true, order: 4 },
      { grade: 'C+', gradeAr: 'جيد مرتفع', minScore: 75, maxScore: 79, gpaValue: 2.5, passingGrade: true, order: 5 },
      { grade: 'C', gradeAr: 'جيد', minScore: 70, maxScore: 74, gpaValue: 2.0, passingGrade: true, order: 6 },
      { grade: 'D+', gradeAr: 'مقبول مرتفع', minScore: 65, maxScore: 69, gpaValue: 1.5, passingGrade: true, order: 7 },
      { grade: 'D', gradeAr: 'مقبول', minScore: 60, maxScore: 64, gpaValue: 1.0, passingGrade: true, order: 8 },
      { grade: 'F', gradeAr: 'راسب', minScore: 0, maxScore: 59, gpaValue: 0.0, passingGrade: false, order: 9 },
    ],
  },
  {
    id: 'passfail',
    key: 'templatePassFail',
    name: 'Pass / Fail Simple Scale',
    nameAr: 'سلّم ناجح / راسب',
    grades: [
      { grade: 'Pass', gradeAr: 'ناجح', minScore: 60, maxScore: 100, gpaValue: 4.0, passingGrade: true, order: 1 },
      { grade: 'Fail', gradeAr: 'راسب', minScore: 0, maxScore: 59, gpaValue: 0.0, passingGrade: false, order: 2 },
    ],
  },
];

export default function SetupStepGrading({
  schoolId,
  counts = {},
  isValid,
}: SetupStepGradingProps) {
  const t = useTranslations('schoolSetup');
  const locale = useLocale();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('percentage');
  const [isApplying, setIsApplying] = useState(false);

  const scaleCount = counts.gradingScales || counts.scales || 0;

  const handleApplyTemplate = async () => {
    const tpl = TEMPLATES.find((t) => t.id === selectedTemplateId);
    if (!tpl) return;

    setIsApplying(true);
    try {
      await gradesApi.createScale({
        schoolId,
        name: tpl.name,
        nameAr: tpl.nameAr,
        isDefault: true,
        // The API requires a non-empty display label for every grade item.
        // Templates already provide the grade code, so use it as the safe default label.
        grades: tpl.grades.map((grade) => ({ ...grade, gradeLabel: grade.grade })),
      });

      await queryClient.invalidateQueries({ queryKey: schoolSetupKeys.detail(schoolId) });
      toast.success(t('grading.success'));
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to create grading scale');
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-bold text-text-primary">{t('steps.grading')}</h3>
        <p className="text-sm text-text-secondary mt-1">{t('stepDesc.grading')}</p>
      </div>

      {/* Current Status Card */}
      <div
        className={`rounded-xl border p-4 flex items-center justify-between ${
          isValid
            ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/50 dark:bg-emerald-950/20 text-emerald-900 dark:text-emerald-300'
            : 'border-amber-200 bg-amber-50/50 dark:border-amber-900/50 dark:bg-amber-950/20 text-amber-900 dark:text-amber-300'
        }`}
      >
        <div className="flex items-center gap-3">
          <CheckCircle2
            className={`h-5 w-5 ${isValid ? 'text-emerald-600' : 'text-amber-600'}`}
          />
          <div>
            <div className="text-sm font-semibold">
              {t('grading.existingSummary', { count: scaleCount })}
            </div>
            <div className="text-xs opacity-80">{t('guidance.grading')}</div>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push(`/${locale}/admin/grades/scales`)}
          endIcon={<ExternalLink className="h-3.5 w-3.5" />}
        >
          {t('openManager')}
        </Button>
      </div>

      {/* Quick Template Card */}
      <div className="rounded-xl border border-border-strong bg-surface-primary p-5 space-y-5">
        <div>
          <h4 className="text-sm font-bold text-text-primary flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            {t('grading.title')}
          </h4>
          <p className="text-xs text-text-secondary mt-0.5">{t('grading.desc')}</p>
        </div>

        <div className="space-y-3">
          {TEMPLATES.map((tpl) => {
            const isSelected = selectedTemplateId === tpl.id;
            return (
              <label
                key={tpl.id}
                className={`flex items-start gap-3 rounded-xl border p-4 cursor-pointer transition-colors ${
                  isSelected
                    ? 'border-primary bg-primary/5 text-text-primary'
                    : 'border-border-strong bg-surface-primary text-text-secondary hover:border-border-light'
                }`}
              >
                <input
                  type="radio"
                  name="gradingTemplate"
                  checked={isSelected}
                  onChange={() => setSelectedTemplateId(tpl.id)}
                  className="mt-0.5 h-4 w-4 border-border-strong text-primary focus:ring-primary/20"
                />
                <div className="text-xs space-y-1">
                  <div className="font-bold text-text-primary">
                    {locale === 'ar' ? tpl.nameAr : tpl.name}
                  </div>
                  <div className="text-[11px] text-text-secondary">
                    {tpl.grades.map((g) => `${g.grade} (${g.minScore}-${g.maxScore})`).join(' • ')}
                  </div>
                </div>
              </label>
            );
          })}
        </div>

        <div>
          <Button
            variant="primary"
            onClick={handleApplyTemplate}
            isLoading={isApplying}
            disabled={isApplying}
            startIcon={<PlusCircle className="h-4 w-4" />}
          >
            {isApplying ? t('grading.applying') : t('grading.applyBtn')}
          </Button>
        </div>
      </div>
    </div>
  );
}
