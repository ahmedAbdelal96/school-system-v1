'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import {
  GraduationCap,
  ExternalLink,
  Percent,
  CheckCircle2,
  AlertCircle,
  Clock,
  Wallet,
} from 'lucide-react';
import Badge from '@/components/ui/badge/Badge';
import { Button } from '@/components/ui/button';
import type { FamilyChildItem } from '@/types/family-intelligence';

interface FamilyChildrenNetworkProps {
  children: FamilyChildItem[];
  currency?: string;
  isMasked?: boolean;
}

export function FamilyChildrenNetwork({
  children = [],
  currency = 'EGP',
  isMasked,
}: FamilyChildrenNetworkProps) {
  const t = useTranslations('parents');

  return (
    <div className="rounded-2xl border border-border-light bg-surface-elevated shadow-theme-xs overflow-hidden">
      {/* Header */}
      <div className="p-5 sm:p-6 border-b border-border-light flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface-secondary/30">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-text-primary flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-brand-600 dark:text-brand-400" />
            Family Children Network ({children.length})
          </h3>
          <p className="text-xs text-text-muted mt-0.5">
            Active enrolled students linked to this household account with sibling rankings and academic/fee summaries.
          </p>
        </div>
      </div>

      {/* Children Grid */}
      <div className="p-5 sm:p-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {children.map((child) => {
          const isGoodAttendance = child.attendanceRate >= 90;
          const isAtRiskAttendance = child.attendanceRate < 80;
          const hasBalance = child.financial.outstanding > 0;

          return (
            <div
              key={child.studentId}
              className="rounded-2xl border border-border-light bg-surface-primary p-4 sm:p-5 flex flex-col justify-between space-y-4 hover:shadow-theme-md hover:-translate-y-0.5 transition-all"
            >
              {/* Card Top: Avatar, Name, Grade & Sibling Rank */}
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400 font-bold text-lg border border-brand-500/20 overflow-hidden">
                      {child.avatar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={child.avatar}
                          alt={child.fullName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span>{child.fullName.slice(0, 2).toUpperCase()}</span>
                      )}
                    </div>

                    <div>
                      <h4 className="font-extrabold text-sm sm:text-base text-text-primary">
                        {child.fullName}
                      </h4>
                      {child.nameAr && (
                        <p className="text-xs font-semibold text-text-muted" dir="rtl">
                          {child.nameAr}
                        </p>
                      )}
                      <p className="text-xs text-text-secondary mt-0.5">
                        {child.gradeLevel} • {child.className}
                      </p>
                    </div>
                  </div>

                  <Badge
                    variant="light"
                    color={child.siblingRank === 1 ? 'dark' : 'primary'}
                    size="sm"
                  >
                    Child #{child.siblingRank}
                  </Badge>
                </div>

                {/* Sibling Discount Badge if applicable */}
                {child.financial.siblingDiscountPercent > 0 && !isMasked && (
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400 text-xs font-semibold">
                    <Percent className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {child.financial.siblingDiscountPercent}% Sibling Discount (-
                      {child.financial.siblingDiscountAmount.toLocaleString()} {currency})
                    </span>
                  </div>
                )}

                {/* Academic & Attendance Metrics */}
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border-light text-xs">
                  <div className="p-2.5 rounded-xl bg-surface-secondary/50">
                    <span className="text-[11px] text-text-muted block font-semibold">
                      Academic Score
                    </span>
                    <span className="text-sm font-extrabold text-text-primary mt-0.5 block">
                      {child.academicAverage}%
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-surface-secondary/50">
                    <span className="text-[11px] text-text-muted block font-semibold">
                      Attendance
                    </span>
                    <span
                      className={`text-sm font-extrabold mt-0.5 block ${
                        isGoodAttendance
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : isAtRiskAttendance
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {child.attendanceRate}%
                    </span>
                  </div>
                </div>

                {/* Financial Summary per Child */}
                <div className="p-2.5 rounded-xl bg-surface-secondary/40 border border-border-light text-xs space-y-1">
                  <div className="flex items-center justify-between text-text-secondary">
                    <span>Billed Tuition:</span>
                    <span className="font-mono font-semibold text-text-primary">
                      {isMasked ? '••••••' : `${child.financial.billed.toLocaleString()} ${currency}`}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-text-secondary">
                    <span>Outstanding:</span>
                    <span
                      className={`font-mono font-bold ${
                        hasBalance && !isMasked
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {isMasked ? '••••••' : `${child.financial.outstanding.toLocaleString()} ${currency}`}
                    </span>
                  </div>
                </div>
              </div>

              {/* Card Footer: 1-Click Action to Student 360 */}
              <div className="pt-2 border-t border-border-light">
                <Link
                  href={`/admin/students/${child.studentId}`}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-border-light bg-surface-elevated text-xs font-bold text-text-primary hover:bg-surface-secondary hover:border-brand-500 hover:text-brand-600 transition-colors"
                >
                  <span>Open Student 360</span>
                  <ExternalLink className="h-3.5 w-3.5 rtl:rotate-180" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
