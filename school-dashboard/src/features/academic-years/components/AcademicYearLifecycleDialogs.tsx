'use client';

import React, { useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AlertTriangle, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import Button from '@/components/ui/button/Button';
import Label from '@/components/form/Label';
import { academicYearsApi } from '@/lib/api/academic-years';
import { academicTermsApi } from '@/lib/api/academic-terms';
import { timetablesApi } from '@/lib/api/timetables';
import { academicYearKeys } from '@/lib/api/hooks/use-academic-years';
import { useMe } from '@/lib/api/hooks/use-auth';
import type { AcademicYearEntity } from '@/types/academic-years';

export type YearLifecycleAction =
  | { type: 'activate'; year: AcademicYearEntity }
  | { type: 'close'; year: AcademicYearEntity }
  | { type: 'copy'; year: AcademicYearEntity };

interface Props {
  action: YearLifecycleAction;
  /** All years on screen, to warn about the currently active one. */
  years: AcademicYearEntity[];
  onClose: () => void;
}

function shiftYear(dateValue: string, years: number): string {
  const d = new Date(dateValue);
  d.setFullYear(d.getFullYear() + years);
  return d.toISOString().slice(0, 10);
}

function shiftDays(dateValue: string, days: number): string {
  const d = new Date(dateValue);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/** "2025-2026" -> "2026-2027"; otherwise append a copy suffix. */
function nextYearName(name: string, suffix: string): string {
  const bumped = name.replace(/\d{4}/g, (y) => String(Number(y) + 1));
  return bumped !== name ? bumped : `${name}${suffix}`;
}

/**
 * Activate / close / copy an academic year on existing backend capabilities:
 * - activate: PATCH /academic-years/:id {status:'active'} (draft|closed -> active;
 *   backend rejects when another year is active — we warn before trying)
 * - close:    PATCH /academic-years/:id {status:'closed'} (active -> closed)
 * - copy:     POST new draft year + POST each term shifted by the same offset
 *             + optional POST /timetables/clone for the weekly timetable.
 *             Partial failures are reported in Arabic, never silently.
 */
export function AcademicYearLifecycleDialogs({ action, years, onClose }: Props) {
  const t = useTranslations('academicYears');
  const locale = useLocale();
  const isRTL = locale === 'ar';
  const queryClient = useQueryClient();
  const { data: me } = useMe();
  const [busy, setBusy] = useState(false);

  const { year } = action;
  const yearName = isRTL && year.nameAr ? year.nameAr : year.name;
  const activeYear = years.find(
    (y) => String(y.status).toLowerCase() === 'active' && y.id !== year.id,
  );

  // Copy form state
  const [copyName, setCopyName] = useState(() =>
    nextYearName(year.name, isRTL ? ' (نسخة)' : ' (copy)'),
  );
  const [copyNameAr, setCopyNameAr] = useState(() =>
    year.nameAr ? nextYearName(year.nameAr, ' (نسخة)') : '',
  );
  const [copyStart, setCopyStart] = useState(() => shiftYear(year.startDate, 1));
  const [copyEnd, setCopyEnd] = useState(() => shiftYear(year.endDate, 1));
  const [copyTerms, setCopyTerms] = useState(true);
  const [copyTimetable, setCopyTimetable] = useState(true);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: academicYearKeys.lists() });
    queryClient.invalidateQueries({ queryKey: academicYearKeys.current() });
    queryClient.invalidateQueries({ queryKey: academicYearKeys.details() });
  };

  const doActivate = async () => {
    setBusy(true);
    try {
      await academicYearsApi.update(year.id, { status: 'active' });
      toast.success(t('lifecycle.activateSuccess', { name: yearName }));
      invalidate();
      onClose();
    } catch {
      toast.error(t('lifecycle.activateError'));
    } finally {
      setBusy(false);
    }
  };

  const doClose = async () => {
    setBusy(true);
    try {
      await academicYearsApi.update(year.id, { status: 'closed' });
      toast.success(t('lifecycle.closeSuccess', { name: yearName }));
      invalidate();
      onClose();
    } catch {
      toast.error(t('lifecycle.closeError'));
    } finally {
      setBusy(false);
    }
  };

  const doCopy = async () => {
    if (copyEnd <= copyStart) {
      toast.error(t('copy.dateError'));
      return;
    }
    const schoolId = me?.user?.schoolId ?? year.schoolId ?? undefined;
    if (!schoolId) {
      toast.error(t('copy.error'));
      return;
    }
    setBusy(true);
    try {
      const created = await academicYearsApi.create({
        schoolId,
        name: copyName.trim(),
        nameAr: copyNameAr.trim() || undefined,
        startDate: copyStart,
        endDate: copyEnd,
        status: 'draft',
      });
      const newName = isRTL && created.nameAr ? created.nameAr : created.name;

      let termsFailed: string[] = [];
      if (copyTerms) {
        const offsetDays = Math.round(
          (new Date(copyStart).getTime() - new Date(year.startDate).getTime()) / 86400000,
        );
        try {
          const terms = await academicTermsApi.getByYear(year.id);
          for (const term of terms as any[]) {
            try {
              await academicTermsApi.create({
                academicYearId: created.id,
                name: term.name,
                nameAr: term.nameAr ?? undefined,
                startDate: shiftDays(term.startDate, offsetDays),
                endDate: shiftDays(term.endDate, offsetDays),
                status: 'draft',
              } as any);
            } catch {
              termsFailed.push(isRTL && term.nameAr ? term.nameAr : term.name);
            }
          }
        } catch {
          termsFailed.push('—');
        }
      }

      let clonedCount: number | null = null;
      let timetableError: string | null = null;
      if (copyTimetable) {
        try {
          const res = await timetablesApi.clone({
            schoolId,
            sourceAcademicYearId: year.id,
            targetAcademicYearId: created.id,
          });
          clonedCount = res.data.cloned;
        } catch (error: any) {
          timetableError =
            error?.response?.status === 400
              ? isRTL
                ? 'لا توجد حصص نشطة في السنة الأصلية لنسخها'
                : 'the source year has no active lessons to copy'
              : isRTL
                ? 'تعذر الوصول لخدمة نسخ الجدول'
                : 'the timetable clone service could not be reached';
        }
      }

      if (termsFailed.length > 0) {
        toast.warning(
          t('copy.partialTerms', { name: newName, details: termsFailed.join(isRTL ? '، ' : ', ') }),
        );
      }
      if (timetableError) {
        toast.warning(t('copy.partialTimetable', { name: newName, details: timetableError }));
      }
      if (termsFailed.length === 0 && !timetableError) {
        toast.success(
          clonedCount !== null
            ? t('copy.successWithTimetable', { name: newName, count: clonedCount })
            : t('copy.success', { name: newName }),
        );
      }
      invalidate();
      onClose();
    } catch {
      toast.error(t('copy.error'));
    } finally {
      setBusy(false);
    }
  };

  const inputClass =
    'w-full rounded-xl border border-border-light bg-surface-primary px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/25';

  const warningBox = (text: string) => (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <p>{text}</p>
    </div>
  );

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto bg-surface-primary text-text-primary">
        {action.type === 'activate' && (
          <>
            <DialogHeader>
              <DialogTitle>{t('lifecycle.activateTitle', { name: yearName })}</DialogTitle>
              <DialogDescription className="text-text-secondary">
                {t('lifecycle.activateDescription')}
              </DialogDescription>
            </DialogHeader>
            {activeYear &&
              warningBox(
                t('lifecycle.activateBlocked', {
                  activeName:
                    isRTL && activeYear.nameAr ? activeYear.nameAr : activeYear.name,
                  name: yearName,
                }),
              )}
            <DialogFooter>
              <Button variant="outline" onClick={onClose} disabled={busy}>
                {t('actions.cancel')}
              </Button>
              <Button onClick={doActivate} isLoading={busy} disabled={busy || !!activeYear}>
                {t('lifecycle.activateConfirm')}
              </Button>
            </DialogFooter>
          </>
        )}

        {action.type === 'close' && (
          <>
            <DialogHeader>
              <DialogTitle>{t('lifecycle.closeTitle', { name: yearName })}</DialogTitle>
              <DialogDescription className="text-text-secondary">
                {t('lifecycle.closeDescription')}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={onClose} disabled={busy}>
                {t('actions.cancel')}
              </Button>
              <Button
                variant="destructive"
                onClick={doClose}
                isLoading={busy}
                disabled={busy}
              >
                {t('lifecycle.closeConfirm')}
              </Button>
            </DialogFooter>
          </>
        )}

        {action.type === 'copy' && (
          <>
            <DialogHeader>
              <DialogTitle>{t('copy.title', { name: yearName })}</DialogTitle>
              <DialogDescription className="text-text-secondary">
                {t('copy.description')}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="copy-year-name">{t('copy.nameLabel')}</Label>
                  <input
                    id="copy-year-name"
                    className={inputClass}
                    value={copyName}
                    onChange={(e) => setCopyName(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="copy-year-name-ar">{t('copy.nameArLabel')}</Label>
                  <input
                    id="copy-year-name-ar"
                    className={inputClass}
                    value={copyNameAr}
                    onChange={(e) => setCopyNameAr(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="copy-year-start">{t('copy.startLabel')}</Label>
                  <input
                    id="copy-year-start"
                    type="date"
                    className={inputClass}
                    value={copyStart}
                    onChange={(e) => setCopyStart(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="copy-year-end">{t('copy.endLabel')}</Label>
                  <input
                    id="copy-year-end"
                    type="date"
                    className={inputClass}
                    value={copyEnd}
                    onChange={(e) => setCopyEnd(e.target.value)}
                  />
                </div>
              </div>
              <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm text-text-primary">
                <input
                  type="checkbox"
                  className="h-4 w-4"
                  checked={copyTerms}
                  onChange={(e) => setCopyTerms(e.target.checked)}
                />
                {t('copy.copyTerms')}
              </label>
              <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm text-text-primary">
                <input
                  type="checkbox"
                  className="h-4 w-4"
                  checked={copyTimetable}
                  onChange={(e) => setCopyTimetable(e.target.checked)}
                />
                {t('copy.copyTimetable')}
              </label>
              {copyTimetable && warningBox(t('copy.timetableWarning'))}
              {busy && (
                <p className="flex items-center gap-2 text-sm text-text-secondary">
                  <Loader2 className="h-4 w-4 animate-spin" /> {t('copy.working')}
                </p>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={onClose} disabled={busy}>
                {t('actions.cancel')}
              </Button>
              <Button onClick={doCopy} isLoading={busy} disabled={busy || !copyName.trim()}>
                {t('copy.confirm')}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
