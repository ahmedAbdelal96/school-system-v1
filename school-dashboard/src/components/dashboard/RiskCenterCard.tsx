'use client';

import React from 'react';
import { Link } from '@/i18n/navigation';
import {
  AlertTriangle,
  AlertCircle,
  Info,
  CheckCircle2,
  ShieldCheck,
  ArrowUpRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface RiskAlert {
  id: string;
  category: string;
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  title: string;
  message: string;
  actionUrl?: string;
  actionLabel?: string;
  assignedRole?: string;
  assignedTo?: string;
  deadline?: string;
  status?: 'NEW' | 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED' | 'ESCALATED';
  successProbability?: number;
  effectivenessScore?: number;
  onAction?: () => void;
  onComplete?: (id: string) => void;
  onEscalate?: (id: string) => void;
}

export interface RiskCenterCardProps {
  title: string;
  subtitle?: string;
  alerts: RiskAlert[];
  nominalTitle?: string;
  nominalMessage?: string;
  criticalBadgeLabel?: string;
  isLoading?: boolean;
  className?: string;
}

export function RiskCenterCard({
  title,
  subtitle,
  alerts = [],
  nominalTitle = 'All Operations Nominal',
  nominalMessage = 'Zero critical risks detected across school operations',
  criticalBadgeLabel = 'Critical',
  isLoading,
  className = '',
}: RiskCenterCardProps) {
  if (isLoading) {
    return (
      <div
        className={`rounded-2xl border border-border-light bg-surface-elevated p-5 shadow-theme-xs animate-pulse space-y-4 ${className}`}
      >
        <div className="h-5 w-48 bg-surface-tertiary rounded" />
        <div className="h-16 bg-surface-tertiary rounded-xl" />
        <div className="h-16 bg-surface-tertiary rounded-xl" />
      </div>
    );
  }

  const criticalCount = alerts.filter((a) => a.severity === 'CRITICAL').length;

  return (
    <div
      className={`rounded-2xl border border-border-light bg-surface-elevated p-5 sm:p-6 shadow-theme-xs space-y-4 ${className}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border-light pb-3">
        <div className="flex items-center gap-2.5">
          <div
            className={`p-2 rounded-xl shrink-0 ${
              criticalCount > 0
                ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 animate-pulse'
                : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {criticalCount > 0 ? (
              <AlertTriangle className="h-4 w-4" />
            ) : (
              <ShieldCheck className="h-4 w-4" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-text-primary">{title}</h3>
              {criticalCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-rose-500/10 text-rose-600 dark:text-rose-400">
                  {criticalCount} {criticalBadgeLabel}
                </span>
              )}
            </div>
            {subtitle && (
              <p className="text-theme-xs text-text-muted mt-0.5">{subtitle}</p>
            )}
          </div>
        </div>
      </div>

      {/* Alert Stream or Nominal State */}
      {alerts.length === 0 ? (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/20 text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <div className="text-xs">
            <p className="font-bold">{nominalTitle}</p>
            <p className="text-emerald-600/80 dark:text-emerald-400/80 mt-0.5">
              {nominalMessage}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.map((alert) => {
            const isCritical = alert.severity === 'CRITICAL';
            const isWarning = alert.severity === 'WARNING';

            const containerStyle = isCritical
              ? 'bg-rose-500/5 border-rose-500/30'
              : isWarning
              ? 'bg-amber-500/5 border-amber-500/30'
              : 'bg-brand-500/5 border-brand-500/30';

            const iconColor = isCritical
              ? 'text-rose-600 dark:text-rose-400'
              : isWarning
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-brand-600 dark:text-brand-400';

            const badgeStyle = isCritical
              ? 'bg-rose-500/10 text-rose-700 dark:text-rose-400'
              : isWarning
              ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
              : 'bg-brand-500/10 text-brand-700 dark:text-brand-400';

            const actionLabel = alert.actionLabel || 'Resolve';

            return (
              <div
                key={alert.id}
                className={`p-3.5 sm:p-4 rounded-xl border ${containerStyle} flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all hover:shadow-theme-xs`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className={`mt-0.5 shrink-0 ${iconColor}`}>
                    {isCritical ? (
                      <AlertCircle className="h-4 w-4" />
                    ) : isWarning ? (
                      <AlertTriangle className="h-4 w-4" />
                    ) : (
                      <Info className="h-4 w-4" />
                    )}
                  </div>
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-text-primary">
                        {alert.title}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${badgeStyle}`}
                      >
                        {alert.category}
                      </span>

                      {/* Optional Workflow Metadata Pills */}
                      {alert.assignedRole && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-surface-secondary border border-border-light text-text-secondary">
                          👤 {alert.assignedRole}
                        </span>
                      )}
                      {alert.deadline && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-surface-secondary border border-border-light text-text-muted">
                          ⏱️ {alert.deadline}
                        </span>
                      )}
                      {alert.status && alert.status !== 'NEW' && (
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            alert.status === 'COMPLETED'
                              ? 'bg-emerald-500/10 text-emerald-600'
                              : alert.status === 'ESCALATED'
                              ? 'bg-rose-500/10 text-rose-600'
                              : 'bg-brand-500/10 text-brand-600'
                          }`}
                        >
                          {alert.status}
                        </span>
                      )}
                      {typeof alert.successProbability === 'number' && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                          🎯 {Math.round(alert.successProbability)}% Success
                        </span>
                      )}
                      {typeof alert.effectivenessScore === 'number' && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-brand-500/10 text-brand-700 dark:text-brand-400 border border-brand-500/20">
                          📈 {alert.effectivenessScore}% Effect.
                        </span>
                      )}
                    </div>
                    <p className="text-theme-xs text-text-secondary leading-relaxed">
                      {alert.message}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {alert.actionUrl ? (
                    <Link href={alert.actionUrl}>
                      <Button
                        size="sm"
                        variant={isCritical ? 'default' : 'outline'}
                        className="h-8 text-xs font-semibold px-3"
                        endIcon={
                          <ArrowUpRight className="h-3.5 w-3.5 rtl:rotate-90" />
                        }
                      >
                        {actionLabel}
                      </Button>
                    </Link>
                  ) : alert.onAction ? (
                    <Button
                      size="sm"
                      variant={isCritical ? 'default' : 'outline'}
                      className="h-8 text-xs font-semibold px-3"
                      onClick={alert.onAction}
                      endIcon={
                        <ArrowUpRight className="h-3.5 w-3.5 rtl:rotate-90" />
                      }
                    >
                      {actionLabel}
                    </Button>
                  ) : null}

                  {alert.onComplete && alert.status !== 'COMPLETED' && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 text-xs font-semibold px-2.5 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10"
                      onClick={() => alert.onComplete?.(alert.id)}
                    >
                      ✓ Complete
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default RiskCenterCard;
