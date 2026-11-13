'use client';

import React, { useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CheckCircle2, Layers, ExternalLink, Sparkles, Loader2, PlusCircle } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import NativeSelect from '@/components/ui/native-select';
import { gradeLevelsApi } from '@/lib/api/grade-levels';
import { classesApi } from '@/lib/api/classes';
import { schoolSetupKeys } from '@/lib/api/hooks/use-school-setup';
import { StageType } from '@/types/grade-levels';

interface SetupStepStructureProps {
  schoolId: string;
  counts?: Record<string, number>;
  isValid: boolean;
}

const STAGE_PRESETS = [
  {
    id: 'kindergarten',
    key: 'stageKindergarten',
    stage: StageType.Kindergarten,
    grades: [
      { name: 'KG 1', nameAr: 'روضة أولى', code: 'KG1' },
      { name: 'KG 2', nameAr: 'روضة ثانية', code: 'KG2' },
    ],
  },
  {
    id: 'primary',
    key: 'stagePrimary',
    stage: StageType.Primary,
    grades: [
      { name: 'Grade 1', nameAr: 'الصف الأول', code: 'G1' },
      { name: 'Grade 2', nameAr: 'الصف الثاني', code: 'G2' },
      { name: 'Grade 3', nameAr: 'الصف الثالث', code: 'G3' },
      { name: 'Grade 4', nameAr: 'الصف الرابع', code: 'G4' },
      { name: 'Grade 5', nameAr: 'الصف الخامس', code: 'G5' },
      { name: 'Grade 6', nameAr: 'الصف السادس', code: 'G6' },
    ],
  },
  {
    id: 'prep',
    key: 'stagePrep',
    stage: StageType.MiddleSchool,
    grades: [
      { name: 'Grade 7', nameAr: 'الصف السابع', code: 'G7' },
      { name: 'Grade 8', nameAr: 'الصف الثامن', code: 'G8' },
      { name: 'Grade 9', nameAr: 'الصف التاسع', code: 'G9' },
    ],
  },
  {
    id: 'secondary',
    key: 'stageSecondary',
    stage: StageType.Secondary,
    grades: [
      { name: 'Grade 10', nameAr: 'الصف العاشر', code: 'G10' },
      { name: 'Grade 11', nameAr: 'الصف الحادي عشر', code: 'G11' },
      { name: 'Grade 12', nameAr: 'الصف الثاني عشر', code: 'G12' },
    ],
  },
];

export default function SetupStepStructure({
  schoolId,
  counts = {},
  isValid,
}: SetupStepStructureProps) {
  const t = useTranslations('schoolSetup');
  const locale = useLocale();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [selectedStages, setSelectedStages] = useState<string[]>(['primary', 'prep']);
  const [sectionsCount, setSectionsCount] = useState<number>(2);
  const [isCreating, setIsCreating] = useState(false);

  const gradeCount = counts.gradeLevels || counts.grades || 0;
  const classCount = counts.classes || 0;

  const toggleStage = (id: string) => {
    setSelectedStages((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  };

  const handleBulkCreate = async () => {
    if (selectedStages.length === 0) {
      toast.error('Please select at least one academic stage');
      return;
    }

    setIsCreating(true);
    try {
      const stagesToBuild = STAGE_PRESETS.filter((s) => selectedStages.includes(s.id));
      let createdGrades = 0;
      let createdClasses = 0;

      for (const stageGroup of stagesToBuild) {
        for (const g of stageGroup.grades) {
          // 1. Create Grade Level
          const createdGradeRes = await gradeLevelsApi.create({
            schoolId,
            name: g.name,
            nameAr: g.nameAr,
            code: g.code,
            stage: stageGroup.stage,
          });
          createdGrades++;

          const gradeId = createdGradeRes.data.id;

          // 2. Create Classes for this grade
          const sectionLettersEn = ['A', 'B', 'C', 'D', 'E'];
          const sectionLettersAr = ['أ', 'ب', 'ج', 'د', 'هـ'];

          for (let i = 0; i < sectionsCount; i++) {
            const letterEn = sectionLettersEn[i] || `${i + 1}`;
            const letterAr = sectionLettersAr[i] || `${i + 1}`;

            await classesApi.create({
              schoolId,
              gradeLevelId: gradeId,
              name: `${g.name} - ${letterEn}`,
              nameAr: `${g.nameAr} - ${letterAr}`,
            });
            createdClasses++;
          }
        }
      }

      await queryClient.invalidateQueries({ queryKey: schoolSetupKeys.detail(schoolId) });
      toast.success(t('structure.success'));
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to create academic structure');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-bold text-text-primary">{t('steps.structure')}</h3>
        <p className="text-sm text-text-secondary mt-1">{t('stepDesc.structure')}</p>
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
              {t('structure.existingSummary', { grades: gradeCount, classes: classCount })}
            </div>
            <div className="text-xs opacity-80">{t('guidance.structure')}</div>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push(`/${locale}/admin/grade-levels`)}
          endIcon={<ExternalLink className="h-3.5 w-3.5" />}
        >
          {t('openManager')}
        </Button>
      </div>

      {/* Fast Inline Generator Card */}
      <div className="rounded-xl border border-border-strong bg-surface-primary p-5 space-y-5">
        <div className="flex items-center justify-between border-b border-border-light pb-3">
          <div>
            <h4 className="text-sm font-bold text-text-primary flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              {t('structure.title')}
            </h4>
            <p className="text-xs text-text-secondary mt-0.5">{t('structure.desc')}</p>
          </div>
        </div>

        {/* Stage Checkboxes */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-text-primary block">
            {t('structure.selectStages')}
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            {STAGE_PRESETS.map((stage) => {
              const isChecked = selectedStages.includes(stage.id);
              return (
                <label
                  key={stage.id}
                  className={`flex items-center gap-3 rounded-xl border p-3 cursor-pointer transition-colors ${
                    isChecked
                      ? 'border-primary bg-primary/5 text-text-primary font-medium'
                      : 'border-border-strong bg-surface-primary text-text-secondary hover:border-border-light'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => toggleStage(stage.id)}
                    className="h-4 w-4 rounded border-border-strong text-primary focus:ring-primary/20"
                  />
                  <div className="text-xs">
                    <div className="font-semibold text-text-primary">
                      {t(`structure.${stage.key}`)}
                    </div>
                    <div className="text-[11px] text-text-secondary">
                      {stage.grades.map((g) => (locale === 'ar' ? g.nameAr : g.name)).join(', ')}
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        {/* Sections Selection */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-primary">
              {t('structure.sectionsPerGrade')}
            </label>
            <NativeSelect
              value={sectionsCount}
              onChange={(e) => setSectionsCount(Number(e.target.value))}
            >
              <option value={1}>1 Section (A / أ)</option>
              <option value={2}>2 Sections (A, B / أ، ب)</option>
              <option value={3}>3 Sections (A, B, C / أ، ب، ج)</option>
              <option value={4}>4 Sections (A, B, C, D / أ، ب، ج، د)</option>
            </NativeSelect>
          </div>
        </div>

        <div className="pt-2">
          <Button
            variant="primary"
            onClick={handleBulkCreate}
            isLoading={isCreating}
            disabled={isCreating || selectedStages.length === 0}
            startIcon={<PlusCircle className="h-4 w-4" />}
          >
            {isCreating ? t('structure.creating') : t('structure.createBtn')}
          </Button>
        </div>
      </div>
    </div>
  );
}
