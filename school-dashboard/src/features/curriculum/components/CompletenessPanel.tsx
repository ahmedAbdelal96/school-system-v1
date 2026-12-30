'use client';

import { useLocale, useTranslations } from 'next-intl';
import { AlertTriangle, CheckCircle2, Gauge, ListChecks } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import { useTimetableCompleteness } from '@/lib/api/hooks/use-curriculum';
import type { MatrixClass, MatrixTeacher } from '@/types/curriculum';
import { localizedName } from './YearGradeSelectors';

interface CompletenessPanelProps {
  academicYearId: string;
  gradeLevelId: string;
  /** Grade classes from the matrix (completeness is per class). */
  classes?: MatrixClass[];
  /** Matrix teachers (for names), when the matrix is loaded. */
  teachers?: MatrixTeacher[];
  /** Draft-aware assigned load per teacherId from the matrix. */
  draftLoadByTeacher?: Map<string, number>;
}

/**
 * Timetable completeness vs the grade curriculum (missing/extra periods
 * per class and subject, explicitly) + every teacher's weekly load.
 */
export default function CompletenessPanel({
  academicYearId,
  gradeLevelId,
  classes = [],
  teachers = [],
  draftLoadByTeacher,
}: CompletenessPanelProps) {
  const t = useTranslations('curriculum');
  const locale = useLocale();
  const query = useTimetableCompleteness(academicYearId, gradeLevelId, classes);

  if (!academicYearId || !gradeLevelId) return null;

  const report = query.data;
  const teacherById = new Map(teachers.map((teacher) => [teacher.teacherId, teacher]));

  // Merge load sources: draft assigned load (live from matrix) wins,
  // then the server workload; scheduled periods come from the workload
  // response too. The cap is the school setting from that response.
  const maxWeeklyPeriods = report?.maxWeeklyPeriods ?? 0;
  const loadRows = new Map<
    string,
    { teacherId: string; name: string; assigned?: number; scheduled?: number; max: number }
  >();
  for (const row of report?.teacherLoads ?? []) {
    loadRows.set(row.teacherId, {
      teacherId: row.teacherId,
      name:
        localizedName(locale, row.name, row.nameAr) ||
        localizedName(
          locale,
          teacherById.get(row.teacherId)?.name,
          teacherById.get(row.teacherId)?.nameAr,
        ),
      assigned: row.assignedPeriods,
      scheduled: row.scheduledPeriods,
      max: maxWeeklyPeriods,
    });
  }
  for (const teacher of teachers) {
    const existing = loadRows.get(teacher.teacherId);
    const draftLoad = draftLoadByTeacher?.get(teacher.teacherId);
    loadRows.set(teacher.teacherId, {
      teacherId: teacher.teacherId,
      name: localizedName(locale, teacher.name, teacher.nameAr) || existing?.name || '',
      assigned: draftLoad ?? existing?.assigned ?? teacher.weeklyLoad,
      scheduled: existing?.scheduled,
      max: maxWeeklyPeriods,
    });
  }
  const sortedLoads = [...loadRows.values()]
    .filter((row) => (row.assigned ?? 0) > 0 || (row.scheduled ?? 0) > 0)
    .sort((a, b) => (b.assigned ?? b.scheduled ?? 0) - (a.assigned ?? a.scheduled ?? 0));

  return (
    <section className="space-y-4 rounded-2xl border border-border-light bg-surface-primary p-4 shadow-theme-sm sm:p-5">
      <div>
        <h2 className="flex items-center gap-2 text-base font-bold text-text-primary">
          <ListChecks className="h-5 w-5 text-primary" aria-hidden />
          {t('completeness.title')}
        </h2>
        <p className="mt-1 text-sm text-text-muted">{t('completeness.description')}</p>
      </div>

      {query.isError ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-error-200 bg-error-50 p-5 text-center">
          <p className="flex items-center gap-2 text-sm text-error-700">
            <AlertTriangle className="h-5 w-5" aria-hidden />
            {t('completeness.loadError')}
          </p>
          <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
            {t('common.retry')}
          </Button>
        </div>
      ) : query.isLoading || !report ? (
        <div className="space-y-2" aria-label={t('common.loading')}>
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-12 animate-pulse rounded-xl bg-surface-tertiary" />
          ))}
        </div>
      ) : report.classes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border-light p-6 text-center">
          <p className="font-semibold text-text-primary">{t('completeness.emptyTitle')}</p>
          <p className="mt-1 text-sm text-text-muted">{t('completeness.emptyDescription')}</p>
        </div>
      ) : (
        <>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {report.classes.map((cls) => {
              const missing = cls.totals.missingPeriods;
              const extra = cls.totals.extraPeriods;
              const gaps = cls.subjects.filter(
                (s) => s.missingPeriods > 0 || s.extraPeriods > 0,
              );
              const unassigned = cls.subjects.filter((s) =>
                cls.unassignedSubjectIds.includes(s.subjectId),
              );
              return (
                <article
                  key={cls.classId}
                  className="rounded-xl border border-border-light p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-text-primary">
                      {localizedName(locale, cls.className, cls.classNameAr)}
                    </h3>
                    {!cls.hasCurriculum ? (
                      <span className="rounded-full bg-warning-50 px-2.5 py-1 text-xs font-semibold text-warning-700">
                        {t('completeness.noCurriculum')}
                      </span>
                    ) : cls.isComplete && extra === 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-success-50 px-2.5 py-1 text-xs font-semibold text-success-700">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                        {t('completeness.classComplete')}
                      </span>
                    ) : (
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          missing > 0
                            ? 'bg-error-50 text-error-700'
                            : 'bg-warning-50 text-warning-700'
                        }`}
                      >
                        {missing > 0
                          ? t('completeness.classMissing', { count: missing })
                          : t('completeness.classExtra', { count: extra })}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-text-muted">
                    {t('completeness.scheduledOfRequired', {
                      scheduled: cls.totals.scheduledPeriods,
                      required: cls.totals.requiredPeriods,
                    })}
                  </p>
                  {cls.hasCurriculum &&
                  gaps.length === 0 &&
                  unassigned.length === 0 &&
                  cls.extraSubjects.length === 0 ? (
                    <p className="mt-2 text-sm text-success-700">
                      {t('completeness.noMissing')}
                    </p>
                  ) : (
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                      {gaps.map((gap) => {
                        const subjectLabel = localizedName(
                          locale,
                          gap.subjectName,
                          gap.subjectNameAr,
                        );
                        return (
                          <li
                            key={gap.subjectId}
                            className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                              gap.missingPeriods > 0
                                ? 'bg-error-50 text-error-700'
                                : 'bg-warning-50 text-warning-700'
                            }`}
                          >
                            {gap.missingPeriods > 0
                              ? t('completeness.subjectMissing', {
                                  subject: subjectLabel,
                                  count: gap.missingPeriods,
                                })
                              : t('completeness.subjectExtra', {
                                  subject: subjectLabel,
                                  count: gap.extraPeriods,
                                })}
                          </li>
                        );
                      })}
                      {unassigned.map((subject) => (
                        <li
                          key={`unassigned-${subject.subjectId}`}
                          className="rounded-full bg-warning-50 px-2.5 py-1 text-xs font-medium text-warning-700"
                        >
                          {t('completeness.subjectUnassigned', {
                            subject: localizedName(
                              locale,
                              subject.subjectName,
                              subject.subjectNameAr,
                            ),
                          })}
                        </li>
                      ))}
                      {cls.extraSubjects.map((subject) => (
                        <li
                          key={`extra-${subject.subjectId}`}
                          className="rounded-full bg-warning-50 px-2.5 py-1 text-xs font-medium text-warning-700"
                        >
                          {t('completeness.extraSubjectScheduled', {
                            subject: localizedName(
                              locale,
                              subject.subjectName,
                              subject.subjectNameAr,
                            ),
                            count: subject.scheduledPeriods,
                          })}
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              );
            })}
          </div>

          <div>
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-text-primary">
              <Gauge className="h-4 w-4 text-primary" aria-hidden />
              {t('completeness.teacherLoadTitle')}
            </h3>
            {sortedLoads.length === 0 ? (
              <p className="text-sm text-text-muted">{t('completeness.emptyDescription')}</p>
            ) : (
              <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                {sortedLoads.map((row) => {
                  const load = row.assigned ?? row.scheduled ?? 0;
                  const overloaded = row.max > 0 && load > row.max;
                  const percent =
                    row.max > 0 ? Math.min(100, Math.round((load / row.max) * 100)) : 0;
                  return (
                    <li
                      key={row.teacherId}
                      className="rounded-xl border border-border-light p-3"
                    >
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="font-semibold text-text-primary">{row.name}</span>
                        <span className={overloaded ? 'font-bold text-error-600' : 'text-text-muted'}>
                          {load} / {row.max}
                          {overloaded
                            ? ` · ${t('completeness.overloaded', { max: row.max })}`
                            : ''}
                        </span>
                      </div>
                      <div
                        className="mt-2 h-2 overflow-hidden rounded-full bg-surface-tertiary"
                        role="progressbar"
                        aria-valuenow={load}
                        aria-valuemin={0}
                        aria-valuemax={row.max}
                        aria-label={row.name}
                      >
                        <div
                          className={`h-full rounded-full ${
                            overloaded ? 'bg-error-500' : 'bg-primary'
                          }`}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                      <p className="mt-1.5 text-xs text-text-muted">
                        {row.assigned !== undefined
                          ? t('completeness.assignedPeriods', { count: row.assigned })
                          : ''}
                        {row.assigned !== undefined && row.scheduled !== undefined
                          ? ' · '
                          : ''}
                        {row.scheduled !== undefined
                          ? t('completeness.scheduledPeriods', { count: row.scheduled })
                          : ''}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  );
}
