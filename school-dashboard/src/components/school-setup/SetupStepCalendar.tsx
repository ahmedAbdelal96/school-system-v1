'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import Input from '@/components/ui/input';
import NativeSelect from '@/components/ui/native-select';
import TimePicker from '@/components/ui/time-picker';
import { Clock, Globe2, AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { calculateSchoolSchedule } from '@/lib/utils/schedule-calculator';

interface SetupStepCalendarProps {
  values: Record<string, any>;
  onChange: (key: string, value: string) => void;
  errors: Record<string, string>;
  currencyLocked?: boolean;
}

const TIMEZONE_OPTIONS = [
  { label: 'Africa/Cairo (EET/EEST UTC+2/3)', value: 'Africa/Cairo' },
  { label: 'Asia/Riyadh (AST UTC+3)', value: 'Asia/Riyadh' },
  { label: 'Asia/Dubai (GST UTC+4)', value: 'Asia/Dubai' },
  { label: 'Europe/London (GMT/BST UTC+0/1)', value: 'Europe/London' },
  { label: 'UTC', value: 'UTC' },
];

const CURRENCY_OPTIONS = [
  { label: 'EGP - Egyptian Pound', value: 'EGP' },
  { label: 'SAR - Saudi Riyal', value: 'SAR' },
  { label: 'AED - UAE Dirham', value: 'AED' },
  { label: 'USD - US Dollar', value: 'USD' },
  { label: 'EUR - Euro', value: 'EUR' },
];

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export default function SetupStepCalendar({
  values,
  onChange,
  errors,
  currencyLocked = false,
}: SetupStepCalendarProps) {
  const t = useTranslations('schoolSetup');

  const startTime = values.schoolDayStartTime || '08:00';
  const endTime = values.schoolDayEndTime || '14:00';
  const periodDuration = Number(values.periodDurationMinutes || 45);
  const periodCount = Number(values.periodCount || 7);

  // Live schedule calculation helper
  const calc = calculateSchoolSchedule(startTime, endTime, periodCount, periodDuration);

  const dayHours = Math.floor(calc.totalDayMinutes / 60);
  const dayMinsRemaining = calc.totalDayMinutes % 60;

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-bold text-text-primary">{t('steps.calendar')}</h3>
        <p className="text-sm text-text-secondary mt-1">{t('stepDesc.calendar')}</p>
      </div>

      {/* Regional & System Defaults */}
      <div className="rounded-xl border border-border-strong bg-surface-primary p-4 md:p-5 space-y-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-text-secondary flex items-center gap-2">
          <Globe2 className="h-4 w-4 text-primary" />
          Regional & Work Week
        </h4>

        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-primary">
              {t('fields.timezone')}
            </label>
            <NativeSelect
              value={values.timezone || 'Africa/Cairo'}
              onChange={(e) => onChange('timezone', e.target.value)}
            >
              {TIMEZONE_OPTIONS.map((tz) => (
                <option key={tz.value} value={tz.value}>
                  {tz.label}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-primary">
              {t('fields.currency')}
            </label>
            <NativeSelect
              value={values.currency || ''}
              onChange={(e) => onChange('currency', e.target.value)}
              disabled={currencyLocked}
            >
              <option value="" disabled>{t('fields.currency')}</option>
              {CURRENCY_OPTIONS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </NativeSelect>
            {currencyLocked && (
              <p className="mt-1 text-xs text-text-secondary">{t('currencyLocked')}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-primary">
              {t('fields.weekStartDay')}
            </label>
            <NativeSelect
              value={values.weekStartDay || 'Sunday'}
              onChange={(e) => onChange('weekStartDay', e.target.value)}
            >
              {WEEKDAYS.map((day) => (
                <option key={day} value={day}>
                  {t(`days.${day}`)}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>
      </div>

      {/* Daily Operational Schedule */}
      <div className="rounded-xl border border-border-strong bg-surface-primary p-4 md:p-5 space-y-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-text-secondary flex items-center gap-2">
          <Clock className="h-4 w-4 text-primary" />
          Daily Operational Schedule
        </h4>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-primary">
              {t('fields.schoolDayStartTime')}
            </label>
            <TimePicker
              value={startTime}
              onChange={(val) => onChange('schoolDayStartTime', val)}
              error={errors.schoolDayStartTime || calc.isInvalidTimeRange}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-primary">
              {t('fields.schoolDayEndTime')}
            </label>
            <TimePicker
              value={endTime}
              onChange={(val) => onChange('schoolDayEndTime', val)}
              error={errors.schoolDayEndTime || calc.isInvalidTimeRange}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-primary">
              {t('fields.periodDurationMinutes')}
            </label>
            <Input
              type="number"
              min="15"
              max="120"
              value={periodDuration}
              onChange={(e) => onChange('periodDurationMinutes', e.target.value)}
              error={errors.periodDurationMinutes || calc.isPeriodOverflow}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-primary">
              {t('fields.periodCount')}
            </label>
            <Input
              type="number"
              min="1"
              max="14"
              value={periodCount}
              onChange={(e) => onChange('periodCount', e.target.value)}
              error={errors.periodCount || calc.isPeriodOverflow}
            />
          </div>
        </div>
      </div>

      {/* Schedule Live Analysis & Validation Feedback */}
      <div className="space-y-3">
        {/* Error 1: Invalid Time Range */}
        {calc.isInvalidTimeRange && (
          <div className="rounded-xl border border-error-500/30 bg-error-50 dark:bg-error-950/30 p-4 text-xs text-error-700 dark:text-error-400 flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-error-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">{t('schedule.invalidTimeRangeError')}</div>
              <p className="mt-0.5 opacity-90">
                Start time ({startTime}) cannot be after or equal to end time ({endTime}).
              </p>
            </div>
          </div>
        )}

        {/* Error 2: Period Overflow */}
        {calc.isPeriodOverflow && (
          <div className="rounded-xl border border-error-500/30 bg-error-50 dark:bg-error-950/30 p-4 text-xs text-error-700 dark:text-error-400 flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-error-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">
                {t('schedule.periodOverflowError', {
                  periodMins: calc.totalPeriodMinutes,
                  dayMins: calc.totalDayMinutes,
                  overflow: calc.overflowMinutes,
                })}
              </div>
              <p className="mt-0.5 opacity-90">
                Please reduce period length or count, or extend the school day hours.
              </p>
            </div>
          </div>
        )}

        {/* Valid Schedule Live Summary */}
        {calc.isValid && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 dark:border-emerald-900/40 dark:bg-emerald-950/20 p-4 text-xs space-y-2">
            <div className="flex items-center gap-2 font-bold text-emerald-800 dark:text-emerald-300 border-b border-emerald-200/60 dark:border-emerald-900/60 pb-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              {t('schedule.summaryTitle')}
            </div>

            <div className="grid gap-2 sm:grid-cols-3 text-emerald-900 dark:text-emerald-200">
              <div>
                <span className="text-text-secondary block">{t('schedule.totalDayDuration', { hours: dayHours, mins: dayMinsRemaining, total: calc.totalDayMinutes })}</span>
              </div>
              <div>
                <span className="text-text-secondary block">{t('schedule.totalPeriodsTime', { mins: calc.totalPeriodMinutes, count: periodCount, duration: periodDuration })}</span>
              </div>
              <div>
                <span className="text-text-secondary block">{t('schedule.unassignedCapacity', { mins: calc.unassignedMinutes })}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
