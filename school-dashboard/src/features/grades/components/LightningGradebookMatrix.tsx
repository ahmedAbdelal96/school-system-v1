'use client';

import React, { useMemo, useState, useRef, useEffect, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import {
  Save,
  Loader2,
  Undo2,
  Keyboard,
  Search,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
} from 'lucide-react';
import Input from '@/components/form/input/InputField';
import { Button } from '@/components/ui/button';
import Badge from '@/components/ui/badge/Badge';
import { GradeStatusBadge } from './GradeStatusBadge';
import type { GradeEntity, TeacherCreateGradeDto } from '@/types/grades';
import { toast } from 'sonner';

export interface AssessmentColumn {
  type: string;
  labelEn: string;
  labelAr: string;
  maxScore: number;
}

export const DEFAULT_ASSESSMENT_COLUMNS: AssessmentColumn[] = [
  { type: 'Exam', labelEn: 'Final Exam', labelAr: 'اختبار نهائي', maxScore: 100 },
  { type: 'Midterm', labelEn: 'Midterm', labelAr: 'منتصف الترم', maxScore: 100 },
  { type: 'Quiz', labelEn: 'Quiz', labelAr: 'اختبار قصير', maxScore: 100 },
  { type: 'Homework', labelEn: 'Homework', labelAr: 'واجب منزلي', maxScore: 100 },
  { type: 'Project', labelEn: 'Project', labelAr: 'مشروع', maxScore: 100 },
  { type: 'Participation', labelEn: 'Participation', labelAr: 'مشاركة', maxScore: 100 },
];

interface StudentItem {
  id: string;
  studentCode?: string | null;
  userId?: string;
  user?: { fullName: string; nameAr?: string | null; email?: string | null };
  users?: { fullName?: string | null; nameAr?: string | null; email?: string | null };
}

interface LightningGradebookMatrixProps {
  students: StudentItem[];
  subjectId: string;
  classId: string;
  academicYearId: string;
  teacherId?: string;
  columns?: AssessmentColumn[];
  existingGrades?: GradeEntity[];
  onSave: (grades: TeacherCreateGradeDto[]) => Promise<void>;
  loading?: boolean;
  locale?: string;
}

interface CellValue {
  score?: number;
  remarks?: string;
  existingId?: string;
  isLocked?: boolean;
}

export function LightningGradebookMatrix({
  students,
  subjectId,
  classId,
  academicYearId,
  teacherId,
  columns = DEFAULT_ASSESSMENT_COLUMNS,
  existingGrades = [],
  onSave,
  loading = false,
  locale = 'en',
}: LightningGradebookMatrixProps) {
  const t = useTranslations('grades');
  const isRtl = locale === 'ar';

  const [search, setSearch] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [activeCell, setActiveCell] = useState<{ r: number; c: number } | null>(null);

  // Matrix State: [studentId][assessmentType] = CellValue
  const [matrix, setMatrix] = useState<Record<string, Record<string, CellValue>>>({});
  const [initialMatrix, setInitialMatrix] = useState<Record<string, Record<string, CellValue>>>({});

  // Refs for grid cells: cellRefs.current[`${rowIndex}-${colIndex}`]
  const cellRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Initialize Matrix from existing grades
  useEffect(() => {
    const nextMatrix: Record<string, Record<string, CellValue>> = {};

    students.forEach((student) => {
      nextMatrix[student.id] = {};
      columns.forEach((col) => {
        nextMatrix[student.id][col.type] = {};
      });
    });

    existingGrades.forEach((grade) => {
      if (nextMatrix[grade.studentId]) {
        const matchingCol = columns.find(
          (c) => c.type.toLowerCase() === (grade.gradeType || '').toLowerCase(),
        );
        const colKey = matchingCol ? matchingCol.type : grade.gradeType;

        if (colKey) {
          nextMatrix[grade.studentId][colKey] = {
            // A null score is "not entered", never a zero.
            score:
              grade.score === null || grade.score === undefined
                ? undefined
                : Number(grade.score),
            remarks: grade.remarks || undefined,
            existingId: grade.id,
            isLocked: Boolean(grade.isLocked),
          };
        }
      }
    });

    setMatrix(nextMatrix);
    setInitialMatrix(JSON.parse(JSON.stringify(nextMatrix)));
  }, [students, columns, existingGrades]);

  // Filtered roster based on search
  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;

    return students.filter((student) => {
      const nameEn = (student.user?.fullName || student.users?.fullName || '').toLowerCase();
      const nameAr = (student.user?.nameAr || student.users?.nameAr || '').toLowerCase();
      const num = (student.studentCode || '').toLowerCase();
      return nameEn.includes(q) || nameAr.includes(q) || num.includes(q);
    });
  }, [students, search]);

  // Track Dirty Cells
  const dirtyList = useMemo(() => {
    const dirty: Array<{ studentId: string; type: string; score?: number; remarks?: string }> = [];

    Object.entries(matrix).forEach(([studentId, colMap]) => {
      Object.entries(colMap).forEach(([colType, cell]) => {
        const initCell = initialMatrix[studentId]?.[colType];
        const scoreChanged = cell?.score !== initCell?.score;
        const remarksChanged = cell?.remarks !== initCell?.remarks;

        if ((scoreChanged || remarksChanged) && typeof cell?.score === 'number') {
          dirty.push({
            studentId,
            type: colType,
            score: cell.score,
            remarks: cell.remarks,
          });
        }
      });
    });

    return dirty;
  }, [matrix, initialMatrix]);

  const dirtyCount = dirtyList.length;

  // Handle score change
  const handleScoreChange = (
    studentId: string,
    colType: string,
    rawVal: string,
    maxScore: number,
  ) => {
    const trimmed = rawVal.trim();
    let parsed: number | undefined = undefined;

    if (trimmed !== '') {
      const num = parseFloat(trimmed);
      if (Number.isFinite(num)) {
        parsed = num;
      }
    }

    setMatrix((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        [colType]: {
          ...prev[studentId]?.[colType],
          score: parsed,
        },
      },
    }));
  };

  // Keyboard Navigation Engine
  const focusCell = useCallback((r: number, c: number) => {
    const targetKey = `${r}-${c}`;
    const el = cellRefs.current[targetKey];
    if (el) {
      el.focus();
      el.select();
      setActiveCell({ r, c });
    }
  }, []);

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    rowIndex: number,
    colIndex: number,
  ) => {
    const maxRow = filteredStudents.length - 1;
    const maxCol = columns.length - 1;

    // Ctrl+S / Cmd+S: Quick Save
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      handleSaveAll();
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      if (e.shiftKey) {
        // Shift+Enter -> Move UP to previous student
        const nextR = rowIndex > 0 ? rowIndex - 1 : maxRow;
        focusCell(nextR, colIndex);
      } else {
        // Enter -> Move DOWN to next student
        const nextR = rowIndex < maxRow ? rowIndex + 1 : 0;
        focusCell(nextR, colIndex);
      }
    } else if (e.key === 'Tab') {
      if (!e.shiftKey && colIndex === maxCol && rowIndex < maxRow) {
        // Move to first col of next student
        e.preventDefault();
        focusCell(rowIndex + 1, 0);
      } else if (e.shiftKey && colIndex === 0 && rowIndex > 0) {
        // Shift+Tab on first col -> Move to last col of previous student
        e.preventDefault();
        focusCell(rowIndex - 1, maxCol);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (rowIndex < maxRow) focusCell(rowIndex + 1, colIndex);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (rowIndex > 0) focusCell(rowIndex - 1, colIndex);
    } else if (e.key === 'ArrowRight') {
      if (isRtl) {
        // In RTL, ArrowRight moves to previous column (left)
        if (colIndex > 0) {
          e.preventDefault();
          focusCell(rowIndex, colIndex - 1);
        }
      } else {
        // In LTR, ArrowRight moves to next column (right)
        if (colIndex < maxCol) {
          e.preventDefault();
          focusCell(rowIndex, colIndex + 1);
        }
      }
    } else if (e.key === 'ArrowLeft') {
      if (isRtl) {
        // In RTL, ArrowLeft moves to next column (right)
        if (colIndex < maxCol) {
          e.preventDefault();
          focusCell(rowIndex, colIndex + 1);
        }
      } else {
        // In LTR, ArrowLeft moves to previous column (left)
        if (colIndex > 0) {
          e.preventDefault();
          focusCell(rowIndex, colIndex - 1);
        }
      }
    }
  };

  // Save All Dirty Changes
  const handleSaveAll = async () => {
    if (dirtyCount === 0 || isSaving) return;

    // Validate out of range scores
    const invalidItems = dirtyList.filter((d) => {
      const col = columns.find((c) => c.type === d.type);
      const max = col?.maxScore ?? 100;
      return typeof d.score === 'number' && (d.score < 0 || d.score > max);
    });

    if (invalidItems.length > 0) {
      toast.error(t('matrix.batchSaveFailed'));
      return;
    }

    const payload: TeacherCreateGradeDto[] = dirtyList.map((item) => ({
      studentId: item.studentId,
      subjectId,
      classId,
      academicYearId,
      gradeType: item.type,
      score: item.score as number,
      maxScore: columns.find((c) => c.type === item.type)?.maxScore ?? 100,
      remarks: item.remarks,
      ...(teacherId ? { teacherId } : {}),
    }));

    setIsSaving(true);
    try {
      await onSave(payload);
      setInitialMatrix(JSON.parse(JSON.stringify(matrix)));
      toast.success(t('matrix.saveSuccess', { count: payload.length }));
    } catch (err: any) {
      toast.error(err?.message || t('messages.loadError'));
    } finally {
      setIsSaving(false);
    }
  };

  // Discard Unsaved Changes
  const handleDiscard = () => {
    setMatrix(JSON.parse(JSON.stringify(initialMatrix)));
    toast.info(t('matrix.allSaved'));
  };

  // Column Statistics Aggregations
  const columnStats = useMemo(() => {
    const stats: Record<
      string,
      { count: number; sum: number; avg: number; min: number; max: number; total: number }
    > = {};

    columns.forEach((col) => {
      let count = 0;
      let sum = 0;
      let min = Infinity;
      let max = -Infinity;

      students.forEach((student) => {
        const score = matrix[student.id]?.[col.type]?.score;
        if (typeof score === 'number' && !isNaN(score)) {
          count++;
          sum += score;
          if (score < min) min = score;
          if (score > max) max = score;
        }
      });

      stats[col.type] = {
        count,
        sum,
        avg: count > 0 ? sum / count : 0,
        min: count > 0 ? min : 0,
        max: count > 0 ? max : 0,
        total: students.length,
      };
    });

    return stats;
  }, [students, columns, matrix]);

  return (
    <div className="space-y-4">
      {/* Top Header Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-xl font-bold text-text-primary tracking-tight">
              {t('matrix.title')}
            </h3>
            <Badge variant="light" color="primary" size="sm">
              <Keyboard className="h-3 w-3 mr-1" />
              Spreadsheet Mode
            </Badge>
          </div>
          <p className="text-sm text-text-secondary mt-0.5">{t('matrix.shortcutsGuide')}</p>
        </div>

        {/* Global Save / Discard Controls */}
        <div className="flex items-center gap-2">
          {dirtyCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleDiscard}
              disabled={isSaving || loading}
              className="text-text-muted hover:text-danger"
            >
              <Undo2 className="h-4 w-4 mr-1" />
              {t('matrix.discard')}
            </Button>
          )}

          <Button
            size="sm"
            onClick={handleSaveAll}
            disabled={isSaving || loading || dirtyCount === 0}
            className={dirtyCount > 0 ? 'bg-primary shadow-md animate-pulse' : ''}
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
            ) : (
              <Save className="h-4 w-4 mr-1.5" />
            )}
            {dirtyCount > 0 ? `${t('matrix.saveAll')} (${dirtyCount})` : t('matrix.allSaved')}
          </Button>
        </div>
      </div>

      {/* Roster Search Bar & Status Tracker */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between bg-surface-secondary/50 p-2.5 rounded-xl border border-border-light">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted rtl:left-auto rtl:right-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('workspace.entrySearchPlaceholder')}
            className="w-full pl-9 pr-3 py-1.5 text-sm bg-surface-elevated border border-border-light rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 rtl:pl-3 rtl:pr-9"
          />
        </div>

        <div className="flex items-center gap-3 text-xs text-text-secondary">
          <span className="flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5 text-success" />
            {t('workspace.entrySummary', {
              entered: Object.values(columnStats).reduce((acc, c) => acc + (c.count > 0 ? 1 : 0), 0),
              total: students.length,
            })}
          </span>
          {dirtyCount > 0 && (
            <Badge variant="warning" size="sm">
              <AlertCircle className="h-3 w-3 mr-1" />
              {t('matrix.unsavedChanges', { count: dirtyCount })}
            </Badge>
          )}
        </div>
      </div>

      {/* Spreadsheet Matrix Grid Container */}
      <div className="relative overflow-x-auto rounded-2xl border border-border-light bg-surface-elevated shadow-sm">
        <table className="w-full border-collapse text-sm">
          {/* Matrix Header */}
          <thead>
            <tr className="bg-surface-secondary/80 border-b border-border-light divide-x divide-border-light rtl:divide-x-reverse text-text-primary">
              {/* Sticky Student Identifier Header */}
              <th className="sticky left-0 rtl:left-auto rtl:right-0 z-20 bg-surface-secondary/95 p-3 text-left rtl:text-right font-semibold min-w-[200px]">
                {t('matrix.studentRoster')}
              </th>

              {/* Assessment Type Columns */}
              {columns.map((col) => (
                <th
                  key={col.type}
                  className="p-3 text-center font-semibold min-w-[130px] whitespace-nowrap"
                >
                  <div>{locale === 'ar' ? col.labelAr : col.labelEn}</div>
                  <div className="text-[11px] font-normal text-text-muted mt-0.5">
                    {t('matrix.maxPoints', { max: col.maxScore })}
                  </div>
                </th>
              ))}

              {/* Real-time Summary Header */}
              <th className="p-3 text-center font-semibold min-w-[100px] bg-surface-secondary/50">
                {t('matrix.average')}
              </th>
            </tr>
          </thead>

          {/* Matrix Body */}
          <tbody className="divide-y divide-border-light">
            {filteredStudents.length === 0 ? (
              <tr>
                <td colSpan={columns.length + 2} className="p-8 text-center text-text-muted">
                  {t('matrix.noStudentsFound')}
                </td>
              </tr>
            ) : (
              filteredStudents.map((student, rowIndex) => {
                const studentName =
                  locale === 'ar'
                    ? student.user?.nameAr ||
                      student.users?.nameAr ||
                      student.user?.fullName ||
                      student.users?.fullName
                    : student.user?.fullName ||
                      student.users?.fullName ||
                      student.user?.nameAr ||
                      student.users?.nameAr;

                // Calculate Student Average & Performance Letter
                let studentScoreSum = 0;
                let studentScoreCount = 0;
                columns.forEach((col) => {
                  const s = matrix[student.id]?.[col.type]?.score;
                  if (typeof s === 'number' && !isNaN(s)) {
                    studentScoreSum += (s / col.maxScore) * 100;
                    studentScoreCount++;
                  }
                });
                const studentAvg =
                  studentScoreCount > 0 ? studentScoreSum / studentScoreCount : null;

                return (
                  <tr
                    key={student.id}
                    className="hover:bg-surface-tertiary/40 transition-colors divide-x divide-border-light/60 rtl:divide-x-reverse"
                  >
                    {/* Sticky Student Row Header */}
                    <td className="sticky left-0 rtl:left-auto rtl:right-0 z-10 bg-surface-elevated/95 p-3 text-left rtl:text-right border-r rtl:border-r-0 rtl:border-l border-border-light">
                      <div className="font-medium text-text-primary truncate max-w-[190px]">
                        {studentName || '-'}
                      </div>
                      {student.studentCode && (
                        <div className="text-[11px] text-text-muted font-mono mt-0.5">
                          <bdi>{student.studentCode}</bdi>
                        </div>
                      )}
                    </td>

                    {/* Assessment Matrix Cells */}
                    {columns.map((col, colIndex) => {
                      const cell = matrix[student.id]?.[col.type];
                      const initialCell = initialMatrix[student.id]?.[col.type];
                      const currentScore = cell?.score;
                      const isDirty =
                        typeof currentScore === 'number' && currentScore !== initialCell?.score;
                      const isInvalid =
                        typeof currentScore === 'number' &&
                        (currentScore < 0 || currentScore > col.maxScore);
                      const isLocked = Boolean(cell?.isLocked);
                      const isFocused =
                        activeCell?.r === rowIndex && activeCell?.c === colIndex;

                      return (
                        <td
                          key={col.type}
                          className={`p-1.5 text-center transition-colors ${
                            isDirty ? 'bg-amber-500/10' : ''
                          } ${isInvalid ? 'bg-danger/10' : ''}`}
                        >
                          <div className="relative flex items-center justify-center">
                            <input
                              ref={(el) => {
                                cellRefs.current[`${rowIndex}-${colIndex}`] = el;
                              }}
                              type="number"
                              min={0}
                              max={col.maxScore}
                              step="any"
                              disabled={isLocked || loading || isSaving}
                              value={
                                typeof currentScore === 'number' && !isNaN(currentScore)
                                  ? currentScore
                                  : ''
                              }
                              onFocus={(e) => {
                                e.target.select();
                                setActiveCell({ r: rowIndex, c: colIndex });
                              }}
                              onKeyDown={(e) => handleKeyDown(e, rowIndex, colIndex)}
                              onChange={(e) =>
                                handleScoreChange(student.id, col.type, e.target.value, col.maxScore)
                              }
                              placeholder="-"
                              className={`w-20 text-center font-mono text-sm py-1.5 px-2 rounded-lg border transition-all focus:outline-none focus:ring-2 disabled:bg-surface-secondary/50 disabled:cursor-not-allowed ${
                                isInvalid
                                  ? 'border-danger text-danger focus:ring-danger/30'
                                  : isDirty
                                    ? 'border-amber-500 text-amber-900 dark:text-amber-200 font-semibold focus:ring-amber-500/30'
                                    : 'border-border-light bg-surface-primary text-text-primary focus:ring-primary/20 focus:border-primary'
                              }`}
                            />
                            {/* Dirty Indicator Pip */}
                            {isDirty && (
                              <span className="absolute -top-1 -right-1 rtl:-right-auto rtl:-left-1 flex h-2 w-2">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                              </span>
                            )}
                          </div>
                        </td>
                      );
                    })}

                    {/* Student Real-time Total / Badge */}
                    <td className="p-2 text-center bg-surface-secondary/20">
                      {studentAvg !== null ? (
                        <GradeStatusBadge score={studentAvg} maxScore={100} />
                      ) : (
                        <span className="text-text-muted text-xs">-</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>

          {/* Matrix Footer Statistics Row */}
          <tfoot>
            <tr className="bg-surface-secondary/90 border-t-2 border-border-light font-medium divide-x divide-border-light rtl:divide-x-reverse">
              <td className="sticky left-0 rtl:left-auto rtl:right-0 z-10 bg-surface-secondary/95 p-3 text-left rtl:text-right border-r rtl:border-r-0 rtl:border-l border-border-light">
                <div className="flex items-center gap-1.5 font-bold text-text-primary text-xs uppercase tracking-wider">
                  <TrendingUp className="h-3.5 w-3.5 text-primary" />
                  {t('matrix.average')}
                </div>
              </td>

              {columns.map((col) => {
                const stat = columnStats[col.type];
                return (
                  <td key={col.type} className="p-2.5 text-center text-xs">
                    <div className="font-bold text-text-primary">
                      {stat.count > 0 ? stat.avg.toFixed(1) : '-'}
                      <span className="text-[10px] text-text-muted font-normal">
                        {' '}
                        / {col.maxScore}
                      </span>
                    </div>
                    <div className="text-[10px] text-text-secondary mt-0.5">
                      {stat.count} / {stat.total} ({Math.round((stat.count / (stat.total || 1)) * 100)}%)
                    </div>
                  </td>
                );
              })}

              <td className="p-2 text-center text-xs text-text-muted font-mono">-</td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Floating Batch Save Bar on Mobile / Scrolled View */}
      {dirtyCount > 0 && (
        <div className="fixed bottom-6 right-6 rtl:right-auto rtl:left-6 z-40 bg-surface-elevated/95 backdrop-blur-md border border-primary/30 shadow-2xl rounded-2xl p-3.5 flex items-center gap-3 animate-in fade-in slide-in-from-bottom-4">
          <div className="flex items-center gap-2">
            <span className="flex h-3 w-3 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-500"></span>
            </span>
            <span className="text-sm font-semibold text-text-primary">
              {t('matrix.unsavedChanges', { count: dirtyCount })}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleDiscard}
              disabled={isSaving || loading}
            >
              {t('matrix.discard')}
            </Button>
            <Button size="sm" onClick={handleSaveAll} disabled={isSaving || loading}>
              {isSaving ? (
                <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
              ) : (
                <Save className="h-4 w-4 mr-1.5" />
              )}
              {t('matrix.saveAll')}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
