'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import {
  Users,
  Mail,
  Phone,
  MapPin,
  IdCard,
  ShieldCheck,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
  Clock,
  Ban,
} from 'lucide-react';
import Badge from '@/components/ui/badge/Badge';
import type { FamilyIdentity, ParentEngagementScore } from '@/types/family-intelligence';

interface Family360HeaderProps {
  family: FamilyIdentity;
  engagement?: ParentEngagementScore;
}

export function Family360Header({ family, engagement }: Family360HeaderProps) {
  const t = useTranslations('parents');

  const getStatusBadge = () => {
    switch (family.status) {
      case 'VIP':
        return (
          <Badge variant="light" color="primary" size="sm">
            <Sparkles className="h-3 w-3 mr-1 text-amber-500" />
            VIP Family
          </Badge>
        );
      case 'AT_RISK':
        return (
          <Badge variant="light" color="error" size="sm">
            <AlertTriangle className="h-3 w-3 mr-1" />
            At Risk
          </Badge>
        );
      default:
        return (
          <Badge variant="light" color="dark" size="sm">
            Standard Family
          </Badge>
        );
    }
  };

  const getFinancialBadge = () => {
    switch (family.financialStanding) {
      case 'GOOD_STANDING':
        return (
          <Badge variant="light" color="success" size="sm">
            <CheckCircle2 className="h-3 w-3 mr-1" />
            Good Standing
          </Badge>
        );
      case 'PENDING':
        return (
          <Badge variant="light" color="warning" size="sm">
            <Clock className="h-3 w-3 mr-1" />
            Pending Balance
          </Badge>
        );
      case 'OVERDUE':
        return (
          <Badge variant="light" color="error" size="sm">
            <AlertTriangle className="h-3 w-3 mr-1" />
            Overdue Balance
          </Badge>
        );
      case 'DEFAULT':
        return (
          <Badge variant="solid" color="error" size="sm">
            <Ban className="h-3 w-3 mr-1" />
            Default / Delinquent
          </Badge>
        );
      default:
        return null;
    }
  };

  return (
    <div className="rounded-2xl border border-border-light bg-surface-elevated p-5 sm:p-6 shadow-theme-xs space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Left: Avatar & Identity */}
        <div className="flex items-start sm:items-center gap-4">
          <div className="relative flex h-16 w-16 sm:h-20 sm:w-20 shrink-0 items-center justify-center rounded-2xl bg-brand-500/10 text-brand-600 dark:text-brand-400 font-extrabold text-xl sm:text-2xl border border-brand-500/20 shadow-sm overflow-hidden">
            {family.avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={family.avatar}
                alt={family.fullName}
                className="h-full w-full object-cover"
              />
            ) : (
              <span>{family.fullName.slice(0, 2).toUpperCase()}</span>
            )}
          </div>

          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold text-text-primary tracking-tight">
                {family.fullName}
              </h1>
              {family.nameAr && (
                <span className="text-sm font-semibold text-text-muted" dir="rtl">
                  ({family.nameAr})
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <Badge variant="light" color="primary" size="sm">
                <Users className="h-3 w-3 mr-1" />
                {family.relationship || 'Primary Guardian'}
              </Badge>
              {getStatusBadge()}
              {getFinancialBadge()}
            </div>
          </div>
        </div>

        {/* Right: Quick Household Stats */}
        <div className="flex items-center gap-3 sm:gap-6 p-3 sm:p-4 rounded-xl bg-surface-secondary/60 border border-border-light shrink-0">
          {engagement && (
            <>
              <div className="text-center px-2 sm:px-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted block">
                  Engagement
                </span>
                <span
                  className={`text-xl sm:text-2xl font-black mt-0.5 block ${
                    engagement.status === 'HIGH'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : engagement.status === 'MEDIUM'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {engagement.engagementScore}%
                </span>
              </div>
              <div className="h-8 w-px bg-border-light" />
            </>
          )}

          <div className="text-center px-2 sm:px-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted block">
              Active Children
            </span>
            <span className="text-xl sm:text-2xl font-black text-text-primary mt-0.5 block">
              {family.activeChildrenCount}
            </span>
          </div>

          <div className="h-8 w-px bg-border-light" />

          <div className="text-center px-2 sm:px-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted block">
              Total Linked
            </span>
            <span className="text-xl sm:text-2xl font-black text-text-secondary mt-0.5 block">
              {family.totalChildrenCount}
            </span>
          </div>
        </div>
      </div>

      {/* Contact Details Bar */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 pt-4 border-t border-border-light text-xs text-text-secondary">
        <div className="flex items-center gap-2 truncate">
          <Phone className="h-4 w-4 text-brand-600 dark:text-brand-400 shrink-0" />
          <span className="font-mono text-text-primary truncate">
            {family.phone || 'No phone recorded'}
          </span>
        </div>

        <div className="flex items-center gap-2 truncate">
          <Mail className="h-4 w-4 text-brand-600 dark:text-brand-400 shrink-0" />
          <span className="text-text-primary truncate">
            {family.email || 'No email recorded'}
          </span>
        </div>

        <div className="flex items-center gap-2 truncate">
          <IdCard className="h-4 w-4 text-brand-600 dark:text-brand-400 shrink-0" />
          <span className="font-mono text-text-primary truncate">
            ID: {family.nationalId || 'Not registered'}
          </span>
        </div>

        <div className="flex items-center gap-2 truncate">
          <MapPin className="h-4 w-4 text-brand-600 dark:text-brand-400 shrink-0" />
          <span className="text-text-primary truncate">
            {family.address || 'Address not recorded'}
          </span>
        </div>
      </div>
    </div>
  );
}
