'use client';

import React from 'react';
import Link from 'next/link';
import { useLocale } from 'next-intl';
import { Users, ChevronRight, UserCheck } from 'lucide-react';
import type { StudentSiblingItem } from '@/types/students';

interface FamilySiblingsCardProps {
  siblings: StudentSiblingItem[];
  isLoading?: boolean;
}

export function FamilySiblingsCard({
  siblings,
  isLoading,
}: FamilySiblingsCardProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-border-strong bg-surface-primary p-5 shadow-theme-xs animate-pulse space-y-3">
        <div className="h-4 w-32 bg-surface-tertiary rounded" />
        <div className="h-16 bg-surface-tertiary rounded-xl" />
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border-strong bg-surface-primary p-5 shadow-theme-xs space-y-3">
      <div className="flex items-center justify-between border-b border-border-light pb-3">
        <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
          <Users className="h-4 w-4 text-purple-600" />
          <span>{isAr ? 'الإخوة المسجلون بالمدرسة' : 'Enrolled Siblings'}</span>
        </h3>
        <span className="text-xs px-2 py-0.5 rounded-full font-bold bg-purple-500/10 text-purple-600">
          {siblings?.length || 0}
        </span>
      </div>

      {(!siblings || siblings.length === 0) ? (
        <div className="py-6 text-center text-xs text-text-secondary">
          <UserCheck className="h-6 w-6 mx-auto mb-1 text-text-tertiary" />
          <p>
            {isAr
              ? 'لا يوجد إخوة مسجلون مرتبطون بنفس ولي الأمر'
              : 'No enrolled siblings discovered for this guardian'}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {siblings.map((sib) => {
            const displayName =
              isAr && sib.fullNameAr ? sib.fullNameAr : sib.fullName;

            return (
              <Link
                key={sib.studentId}
                href={`/students/${sib.studentId}?tab=overview`}
                className="flex items-center justify-between p-2.5 rounded-xl border border-border-light bg-surface-secondary/40 hover:bg-surface-secondary transition-all group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-8 w-8 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 font-bold text-xs flex items-center justify-center shrink-0">
                    {displayName.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-text-primary group-hover:text-primary transition-colors truncate">
                      {displayName}
                    </p>
                    <p className="text-theme-xs text-text-secondary truncate">
                      {sib.gradeLevelName || ''}{' '}
                      {sib.className ? `• ${sib.className}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-theme-xs px-2 py-0.5 rounded-md font-semibold bg-surface-tertiary text-text-secondary">
                    {sib.relationship || (isAr ? 'أخ / أخت' : 'Sibling')}
                  </span>
                  <ChevronRight className="h-4 w-4 text-text-secondary group-hover:text-primary rtl:rotate-180 transition-transform" />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default FamilySiblingsCard;
