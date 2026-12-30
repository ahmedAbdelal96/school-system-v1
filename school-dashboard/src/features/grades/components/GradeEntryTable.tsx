'use client';

import React, { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import Input from '@/components/form/input/InputField';
import Select from '@/components/form/Select';
import { Button } from '@/components/ui/button';
import { GradeStatusBadge } from './GradeStatusBadge';
import { Save, Loader2 } from 'lucide-react';
import type { GradeEntity } from '@/types/grades';

interface GradeEntryTableProps {
  students: Array<{
    id: string;
    userId: string;
    user?: { fullName: string; nameAr?: string | null };
    users?: { fullName?: string | null; nameAr?: string | null };
  }>;
  subjectId: string;
  classId: string;
  academicYearId: string;
  teacherId?: string;
  gradeType: string;
  existingGrades?: GradeEntity[];
  onSave: (grades: any[]) => Promise<void>;
  loading?: boolean;
}

export function GradeEntryTable({
  students,
  subjectId,
  classId,
  academicYearId,
  teacherId,
  gradeType,
  existingGrades = [],
  onSave,
  loading = false,
}: GradeEntryTableProps) {
  const t = useTranslations('grades');
  const [isSaving, setIsSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [entryFilter, setEntryFilter] = useState<'all' | 'entered' | 'unentered'>('all');
  const [gradeData, setGradeData] = useState<Record<string, { score?: number; remarks?: string }>>(
    () => {
      const initial: Record<string, { score?: number; remarks?: string }> = {};
      existingGrades.forEach((grade) => {
        initial[grade.studentId] = {
          // A null score is "not entered", never a zero.
          score:
            grade.score === null || grade.score === undefined
              ? undefined
              : Number(grade.score),
          remarks: grade.remarks || undefined,
        };
      });
      return initial;
    },
  );

  const handleScoreChange = (studentId: string, score: string) => {
    setGradeData((prev) => {
      const next = { ...prev };
      const parsed = score.trim() === '' ? undefined : parseFloat(score);
      next[studentId] = { ...next[studentId], score: Number.isFinite(parsed as number) ? parsed : undefined };
      return next;
    });
  };

  const handleRemarksChange = (studentId: string, remarks: string) => {
    setGradeData((prev) => ({
      ...prev,
      [studentId]: { ...prev[studentId], remarks: remarks || undefined },
    }));
  };

  const roster = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return students.filter((student) => {
      const fullName = student.user?.fullName || student.users?.fullName || '';
      const nameAr = student.user?.nameAr || student.users?.nameAr || '';
      const matchesSearch =
        !normalizedSearch ||
        fullName.toLowerCase().includes(normalizedSearch) ||
        nameAr.toLowerCase().includes(normalizedSearch);

      const hasScore = typeof gradeData[student.id]?.score === 'number';
      const matchesFilter =
        entryFilter === 'all' ||
        (entryFilter === 'entered' && hasScore) ||
        (entryFilter === 'unentered' && !hasScore);

      return matchesSearch && matchesFilter;
    });
  }, [students, search, entryFilter, gradeData]);

  const enteredCount = useMemo(
    () => Object.values(gradeData).filter((item) => typeof item.score === 'number').length,
    [gradeData],
  );

  const handleSaveAll = async () => {
    const grades = Object.entries(gradeData)
      .filter(([, data]) => typeof data.score === 'number')
      .map(([studentId, data]) => ({
        studentId,
        subjectId,
        classId,
        academicYearId,
        gradeType,
        score: data.score,
        maxScore: 100,
        remarks: data.remarks,
        ...(teacherId ? { teacherId } : {}),
      }));

    if (!grades.length) return;

    setIsSaving(true);
    try {
      await onSave(grades);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-lg font-semibold text-text-primary">{t('titles.gradebook')}</h3>
          <p className="text-sm text-text-secondary">
            {t('workspace.entrySummary', {
              entered: enteredCount,
              total: students.length,
            })}
          </p>
        </div>
        <Button onClick={handleSaveAll} disabled={isSaving || loading || enteredCount === 0}>
          {isSaving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
          {t('actions.save')}
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          type="text"
          value={search}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
          placeholder={t('workspace.entrySearchPlaceholder')}
        />
        <Select
          value={entryFilter}
          onChange={(value) => setEntryFilter(value as 'all' | 'entered' | 'unentered')}
          options={[
            { value: 'all', label: t('workspace.all') },
            { value: 'entered', label: t('workspace.entered') },
            { value: 'unentered', label: t('workspace.unentered') },
          ]}
        />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border-light bg-surface-elevated">
        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-surface-secondary">
              <th className="p-3 text-left text-text-primary font-semibold">{t('fields.student')}</th>
              <th className="p-3 text-left text-text-primary font-semibold">{t('fields.score')}</th>
              <th className="p-3 text-left text-text-primary font-semibold">{t('fields.gradeLabel')}</th>
              <th className="p-3 text-left text-text-primary font-semibold">{t('fields.remarks')}</th>
            </tr>
          </thead>
          <tbody>
            {roster.map((student) => {
              const currentGrade = gradeData[student.id];
              const score = currentGrade?.score;

              return (
                <tr key={student.id} className="border-b border-border-light hover:bg-surface-tertiary">
                  <td className="p-3 text-text-primary">
                    {student.user?.fullName || student.users?.fullName || '-'}
                  </td>
                  <td className="p-3">
                    <Input
                      type="number"
                      min="0"
                      max="100"
                      value={typeof score === 'number' ? String(score) : ''}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        handleScoreChange(student.id, e.target.value)
                      }
                      className="w-24"
                      placeholder="—"
                    />
                  </td>
                  <td className="p-3">
                    {typeof score === 'number' ? <GradeStatusBadge score={score} maxScore={100} /> : '-'}
                  </td>
                  <td className="p-3">
                    <Input
                      type="text"
                      value={currentGrade?.remarks || ''}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        handleRemarksChange(student.id, e.target.value)
                      }
                      placeholder={t('placeholders.enterRemarks')}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
