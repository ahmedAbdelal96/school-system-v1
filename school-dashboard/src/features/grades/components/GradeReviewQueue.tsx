'use client';

import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle,
  CheckCheck,
  ClipboardCheck,
  Lock,
  Send,
  XCircle,
} from 'lucide-react';
import Button from '@/components/ui/button/Button';
import Select from '@/components/form/Select';
import { Modal } from '@/components/ui/modal';
import { gradesApi } from '@/lib/api/grades';
import { gradesKeys, useGradesList } from '@/lib/api/hooks/use-grades';
import { useClassList } from '@/lib/api/hooks/use-classes';
import { useGradeLevelList } from '@/lib/api/hooks/use-grade-levels';
import { useSubjectList } from '@/lib/api/hooks/use-subjects';
import type { GradeEntity, GradeStatus } from '@/types/grades';
import { localizedName } from '@/features/curriculum/components/YearGradeSelectors';

const STATUSES: GradeStatus[] = [
  'pending_approval',
  'draft',
  'approved',
  'published',
  'rejected',
];
const PAGE_SIZE = 50;

const statusBadgeClass: Record<GradeStatus, string> = {
  draft: 'bg-surface-tertiary text-text-muted',
  pending_approval: 'bg-warning-50 text-warning-700',
  approved: 'bg-primary/10 text-primary',
  published: 'bg-success-50 text-success-700',
  rejected: 'bg-error-50 text-error-700',
};

function studentLabel(grade: GradeEntity, locale: string): string {
  return (
    (locale.startsWith('ar') ? grade.studentNameAr : grade.studentName) ||
    grade.studentName ||
    grade.studentNameAr ||
    grade.students?.users?.nameAr ||
    grade.students?.users?.fullName ||
    grade.student?.user?.fullName ||
    ''
  );
}

export default function GradeReviewQueue() {
  const t = useTranslations('grades');
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<GradeStatus>('pending_approval');
  const [gradeLevelId, setGradeLevelId] = useState('');
  const [classId, setClassId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [rejectTarget, setRejectTarget] = useState<GradeEntity | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const gradesQuery = useGradesList({
    status,
    classId: classId || undefined,
    subjectId: subjectId || undefined,
    page,
    limit: PAGE_SIZE,
    sortBy: 'createdAt',
    sortOrder: 'desc',
  });
  // Tab counts (one cheap total-only query per status).
  const countsQuery = useQuery({
    queryKey: [...gradesKeys.all, 'review-counts', classId, subjectId],
    queryFn: async () => {
      const entries = await Promise.all(
        STATUSES.map(async (s) => {
          const res = await gradesApi.getAll({
            status: s,
            classId: classId || undefined,
            subjectId: subjectId || undefined,
            page: 1,
            limit: 1,
          });
          return [s, res.data.total ?? 0] as const;
        }),
      );
      return Object.fromEntries(entries) as Record<GradeStatus, number>;
    },
  });

  const gradeLevelsQuery = useGradeLevelList({ limit: 100 });
  const classesQuery = useClassList({
    gradeLevelId: gradeLevelId || undefined,
    limit: 100,
  });
  const subjectsQuery = useSubjectList({ limit: 100 });

  const grades = useMemo(() => gradesQuery.data?.data ?? [], [gradesQuery.data]);
  const total = gradesQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const selectedGrades = grades.filter((grade) => selected.has(grade.id));
  const allShownSelected =
    grades.length > 0 && grades.every((grade) => selected.has(grade.id));

  const refresh = async () => {
    setSelected(new Set());
    await queryClient.invalidateQueries({ queryKey: gradesKeys.all });
  };

  const bulkMutation = useMutation({
    mutationFn: async (action: 'approve' | 'publish' | 'approvePublish' | 'lock') => {
      const ids = selectedGrades.map((grade) => grade.id);
      if (action === 'approve') await gradesApi.bulkApprove(ids);
      else if (action === 'publish') await gradesApi.bulkPublish(ids);
      else if (action === 'lock') await gradesApi.bulkLock(ids);
      else {
        await gradesApi.bulkApprove(ids);
        await gradesApi.bulkPublish(ids);
      }
      return { action, count: ids.length };
    },
    onSuccess: async ({ action, count }) => {
      toast.success(
        action === 'approve'
          ? t('review.approveSuccess', { count })
          : action === 'publish'
            ? t('review.publishSuccess', { count })
            : action === 'lock'
              ? t('review.lockSuccess', { count })
              : t('review.approvePublishSuccess', { count }),
      );
      await refresh();
    },
    onError: async () => {
      toast.error(t('review.actionError'));
      // e.g. approve succeeded but publish failed: show the true state.
      await refresh();
    },
  });

  const rejectMutation = useMutation({
    mutationFn: () => gradesApi.reject(rejectTarget!.id, rejectReason.trim()),
    onSuccess: async () => {
      toast.success(t('review.rejectSuccess'));
      setRejectTarget(null);
      setRejectReason('');
      await refresh();
    },
    onError: () => toast.error(t('review.actionError')),
  });

  const resetPageAndSelection = () => {
    setPage(1);
    setSelected(new Set());
  };

  const toggleSelected = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="space-y-5">
      {/* Status tabs with counts */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label={t('review.status')}>
        {STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={status === s}
            onClick={() => {
              setStatus(s);
              resetPageAndSelection();
            }}
            className={`inline-flex h-11 items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors ${
              status === s
                ? 'border-primary bg-primary text-white'
                : 'border-border-light bg-surface-primary text-text-primary hover:bg-surface-tertiary'
            }`}
          >
            {t(`workspace.status.${s}`)}
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                status === s ? 'bg-white/20 text-white' : 'bg-surface-tertiary text-text-muted'
              }`}
            >
              {countsQuery.data?.[s] ?? '…'}
            </span>
          </button>
        ))}
      </div>

      {/* Filters: grade narrows classes; class + subject filter the queue */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border-light bg-surface-primary p-4 shadow-theme-sm sm:flex-row sm:p-5">
        <div className="w-full sm:w-56">
          <Select
            label={t('review.filterGrade')}
            options={[
              { value: '', label: t('review.allGrades') },
              ...(gradeLevelsQuery.data?.data ?? []).map((g) => ({
                value: g.id,
                label: localizedName(locale, g.name, g.nameAr),
              })),
            ]}
            value={gradeLevelId}
            onChange={(value) => {
              setGradeLevelId(value);
              setClassId('');
              resetPageAndSelection();
            }}
          />
        </div>
        <div className="w-full sm:w-56">
          <Select
            label={t('review.filterClass')}
            options={[
              { value: '', label: t('review.allClasses') },
              ...(classesQuery.data?.data ?? []).map((c) => ({
                value: c.id,
                label: localizedName(locale, c.name, c.nameAr),
              })),
            ]}
            value={classId}
            onChange={(value) => {
              setClassId(value);
              resetPageAndSelection();
            }}
          />
        </div>
        <div className="w-full sm:w-56">
          <Select
            label={t('review.filterSubject')}
            options={[
              { value: '', label: t('review.allSubjects') },
              ...(subjectsQuery.data?.data ?? []).map((s) => ({
                value: s.id,
                label: localizedName(locale, s.name, s.nameAr),
              })),
            ]}
            value={subjectId}
            onChange={(value) => {
              setSubjectId(value);
              resetPageAndSelection();
            }}
          />
        </div>
      </div>

      {/* Bulk action bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border-light bg-surface-primary p-4 shadow-theme-sm lg:flex-row lg:items-center lg:justify-between">
        <p className="text-sm font-semibold text-text-primary">
          {t('review.totalCount', { count: total })}
          {selected.size > 0 ? (
            <span className="ms-3 text-primary">
              {t('review.selectedCount', { count: selected.size })}
            </span>
          ) : null}
        </p>
        <div className="flex flex-wrap gap-2">
          {status === 'pending_approval' ? (
            <>
              <Button
                variant="outline"
                disabled={selected.size === 0 || bulkMutation.isPending}
                onClick={() => bulkMutation.mutate('approve')}
                startIcon={<CheckCheck className="h-5 w-5" aria-hidden />}
              >
                {t('review.approve')}
              </Button>
              <Button
                disabled={selected.size === 0 || bulkMutation.isPending}
                isLoading={bulkMutation.isPending}
                onClick={() => bulkMutation.mutate('approvePublish')}
                startIcon={<Send className="h-5 w-5" aria-hidden />}
              >
                {t('review.approveAndPublish')}
              </Button>
            </>
          ) : null}
          {status === 'approved' ? (
            <Button
              disabled={selected.size === 0 || bulkMutation.isPending}
              isLoading={bulkMutation.isPending}
              onClick={() => bulkMutation.mutate('publish')}
              startIcon={<Send className="h-5 w-5" aria-hidden />}
            >
              {t('review.publish')}
            </Button>
          ) : null}
          {status === 'published' ? (
            <Button
              variant="outline"
              disabled={selected.size === 0 || bulkMutation.isPending}
              isLoading={bulkMutation.isPending}
              onClick={() => bulkMutation.mutate('lock')}
              startIcon={<Lock className="h-5 w-5" aria-hidden />}
            >
              {t('review.lock')}
            </Button>
          ) : null}
        </div>
      </div>

      {gradesQuery.isError ? (
        <div className="rounded-2xl border border-error-200 bg-error-50 p-6 text-center">
          <AlertTriangle className="mx-auto mb-2 h-8 w-8 text-error-600" aria-hidden />
          <p className="mb-4 text-sm text-error-700">{t('review.loadError')}</p>
          <Button variant="outline" onClick={() => void gradesQuery.refetch()}>
            {t('review.retry')}
          </Button>
        </div>
      ) : gradesQuery.isLoading ? (
        <div className="space-y-2" aria-label={t('review.loading')}>
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl bg-surface-tertiary" />
          ))}
        </div>
      ) : grades.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border-light bg-surface-primary p-10 text-center">
          <ClipboardCheck className="mx-auto mb-3 h-10 w-10 text-primary" aria-hidden />
          <h3 className="mb-1 text-base font-bold text-text-primary">
            {t('review.emptyTitle')}
          </h3>
          <p className="mx-auto max-w-md text-sm text-text-muted">
            {t('review.emptyDescription')}
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-border-light bg-surface-primary shadow-theme-sm">
            <table className="w-full min-w-[860px] text-sm">
              <thead>
                <tr className="border-b border-border-light bg-surface-tertiary text-text-muted">
                  <th className="px-4 py-3 text-start">
                    <input
                      type="checkbox"
                      checked={allShownSelected}
                      onChange={(e) =>
                        setSelected(
                          e.target.checked
                            ? new Set(grades.map((grade) => grade.id))
                            : new Set(),
                        )
                      }
                      aria-label={t('review.selectAll')}
                      className="h-5 w-5 cursor-pointer accent-primary"
                    />
                  </th>
                  <th className="px-3 py-3 text-start font-semibold">{t('review.student')}</th>
                  <th className="px-3 py-3 text-start font-semibold">{t('review.subject')}</th>
                  <th className="px-3 py-3 text-start font-semibold">{t('review.class')}</th>
                  <th className="px-3 py-3 text-center font-semibold">{t('review.score')}</th>
                  <th className="px-3 py-3 text-start font-semibold">
                    {t('review.gradeType')}
                  </th>
                  <th className="px-3 py-3 text-start font-semibold">{t('review.teacher')}</th>
                  <th className="px-3 py-3 text-start font-semibold">{t('review.status')}</th>
                  <th className="px-3 py-3" aria-label={t('review.reject')} />
                </tr>
              </thead>
              <tbody>
                {grades.map((grade) => {
                  const gradeStatus = grade.status ?? status;
                  return (
                    <tr
                      key={grade.id}
                      className={`border-b border-border-light last:border-0 ${
                        selected.has(grade.id) ? 'bg-primary/5' : ''
                      }`}
                    >
                      <td className="px-4 py-2">
                        <input
                          type="checkbox"
                          checked={selected.has(grade.id)}
                          onChange={() => toggleSelected(grade.id)}
                          aria-label={studentLabel(grade, locale)}
                          className="h-5 w-5 cursor-pointer accent-primary"
                        />
                      </td>
                      <td className="px-3 py-2 font-semibold text-text-primary">
                        {studentLabel(grade, locale)}
                      </td>
                      <td className="px-3 py-2 text-text-primary">
                        {localizedName(
                          locale,
                          grade.subjectName ?? grade.subjects?.name ?? grade.subject?.name,
                          grade.subjectNameAr ?? grade.subjects?.nameAr ?? grade.subject?.nameAr,
                        )}
                      </td>
                      <td className="px-3 py-2 text-text-primary">
                        {localizedName(
                          locale,
                          grade.className ?? grade.classes?.name ?? grade.class?.name,
                          grade.classNameAr ?? grade.classes?.nameAr ?? grade.class?.nameAr,
                        )}
                      </td>
                      <td className="px-3 py-2 text-center font-bold text-text-primary">
                        {grade.isAbsent
                          ? t('review.absent')
                          : `${grade.score} / ${grade.maxScore}`}
                      </td>
                      <td className="px-3 py-2 text-text-muted">
                        {(locale.startsWith('ar') ? grade.gradeTypeAr : undefined) ||
                          grade.gradeType}
                      </td>
                      <td className="px-3 py-2 text-text-muted">
                        {localizedName(
                          locale,
                          grade.teacherName ?? grade.users?.fullName ?? grade.teacher?.fullName,
                          grade.teacherNameAr ?? grade.users?.nameAr,
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusBadgeClass[gradeStatus]}`}
                        >
                          {t(`workspace.status.${gradeStatus}`)}
                          {grade.isLocked ? ` · ${t('review.locked')}` : ''}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-center">
                        {gradeStatus === 'pending_approval' || gradeStatus === 'draft' ? (
                          <button
                            type="button"
                            onClick={() => setRejectTarget(grade)}
                            aria-label={`${t('review.reject')} — ${studentLabel(grade, locale)}`}
                            title={t('review.reject')}
                            className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-error-600 transition-colors hover:bg-error-50"
                          >
                            <XCircle className="h-5 w-5" aria-hidden />
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 ? (
            <div className="flex items-center justify-between">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => {
                  setPage((p) => p - 1);
                  setSelected(new Set());
                }}
              >
                {t('review.previous')}
              </Button>
              <span className="text-sm text-text-muted">
                {t('review.pageOf', { page, totalPages })}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => {
                  setPage((p) => p + 1);
                  setSelected(new Set());
                }}
              >
                {t('review.next')}
              </Button>
            </div>
          ) : null}
        </>
      )}

      <Modal
        isOpen={rejectTarget !== null}
        onClose={() => setRejectTarget(null)}
        className="max-w-md p-6"
      >
        <h3 className="mb-1 text-lg font-bold text-text-primary">{t('review.rejectTitle')}</h3>
        <p className="mb-4 text-sm text-text-muted">
          {rejectTarget ? studentLabel(rejectTarget, locale) : ''}
        </p>
        <label className="mb-1 block text-sm font-semibold text-text-primary">
          {t('review.rejectReason')}
        </label>
        <textarea
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          rows={3}
          className="w-full rounded-xl border border-border-light bg-surface-primary px-3 py-2 text-sm text-text-primary focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setRejectTarget(null)}>
            {t('review.cancel')}
          </Button>
          <Button
            variant="destructive"
            disabled={rejectReason.trim().length === 0 || rejectMutation.isPending}
            isLoading={rejectMutation.isPending}
            onClick={() => rejectMutation.mutate()}
          >
            {t('review.rejectConfirm')}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
