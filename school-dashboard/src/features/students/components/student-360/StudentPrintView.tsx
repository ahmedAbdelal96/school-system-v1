'use client';

import React from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { StudentProfile360, StudentTimelineV2Item } from '@/types/student-profile';

/**
 * Print-only student file: header facts, overview cards, permanent health
 * profile, open alerts and the timeline pages loaded so far. Rendered
 * hidden on screen; the shell hides the interactive UI when printing.
 */
export function StudentPrintView({
  profile,
  timelineItems,
}: {
  profile: StudentProfile360 | undefined;
  timelineItems: StudentTimelineV2Item[];
}) {
  const locale = useLocale();
  const isAr = locale === 'ar';
  const t = useTranslations('students.profile360');

  if (!profile) return null;
  const { student, cards, alerts, healthProfile } = profile;
  const name = (isAr && student.nameAr) || student.name;
  const fmtNum = (value: number | null | undefined) =>
    value === null || value === undefined ? '—' : new Intl.NumberFormat(isAr ? 'ar-EG' : 'en-US').format(value);
  const fmtPercent = (value: number | null | undefined) =>
    value === null || value === undefined ? '—' : `${fmtNum(value)}${isAr ? '٪' : '%'}`;
  const fmtDate = (value: string | null | undefined) => {
    if (!value) return '—';
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime())
      ? value
      : parsed.toLocaleDateString(isAr ? 'ar-EG' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' });
  };

  return (
    <div className="student-print-view hidden text-black">
      <header className="border-b-2 border-black pb-4">
        <p className="text-xs font-semibold uppercase tracking-wide">{t('printTitle')}</p>
        <h1 className="mt-1 text-2xl font-black">{name}</h1>
        <p className="mt-1 text-sm">
          {[student.gradeName, student.sectionName, student.academicYearName].filter(Boolean).join(' • ')}
        </p>
        <p className="mt-1 text-sm">
          {student.code ? `${isAr ? 'كود الطالب' : 'Student code'}: ${student.code} • ` : ''}
          {student.admissionDate ? t('inSchoolSince', { date: fmtDate(student.admissionDate) }) : ''}
          {profile.yearsInSchool !== null ? ` • ${t('yearsInSchool', { count: profile.yearsInSchool })}` : ''}
        </p>
        {student.parentName ? (
          <p className="mt-1 text-sm">
            {t('parent')}: {student.parentName}
            {student.parentPhone ? ` • ${student.parentPhone}` : ''}
          </p>
        ) : null}
        <p className="mt-2 text-xs">{t('printGeneratedAt', { date: fmtDate(new Date().toISOString()) })}</p>
      </header>

      <section className="mt-5">
        <h2 className="text-base font-black">{t('cardsTitle')}</h2>
        <table className="mt-2 w-full border-collapse text-sm">
          <tbody>
            {(
              [
                [t('attendancePercent'), fmtPercent(cards.attendancePercent)],
                [t('absentDays'), fmtNum(cards.absentDays)],
                [t('unexcusedDays'), fmtNum(cards.unexcusedDays)],
                [t('averagePercent'), fmtPercent(cards.averagePercent)],
                [t('dueTotal'), fmtNum(cards.dueTotal)],
                [t('overdueTotal'), fmtNum(cards.overdueTotal)],
                [t('activeLoans'), fmtNum(cards.activeLoans)],
                [t('overdueLoans'), fmtNum(cards.overdueLoans)],
              ] as Array<[string, string]>
            ).map(([label, value]) => (
              <tr key={label} className="border-b border-gray-300">
                <th className="py-1.5 pe-4 text-start font-semibold">{label}</th>
                <td className="py-1.5 font-bold">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {cards.weakestSubject ? (
          <p className="mt-2 text-sm">{t('weakestSubject', { subject: cards.weakestSubject })}</p>
        ) : null}
        {cards.nextInstallment ? (
          <p className="mt-1 text-sm">
            {t('nextInstallment', {
              amount: fmtNum(cards.nextInstallment.amount),
              date: fmtDate(cards.nextInstallment.dueDate),
            })}
          </p>
        ) : null}
      </section>

      {healthProfile ? (
        <section className="mt-5">
          <h2 className="text-base font-black">{t('healthProfileTitle')}</h2>
          <table className="mt-2 w-full border-collapse text-sm">
            <tbody>
              {(
                [
                  [t('bloodType'), healthProfile.bloodType],
                  [t('allergies'), healthProfile.allergies],
                  [t('chronicConditions'), healthProfile.chronicConditions],
                  [t('medications'), healthProfile.medications],
                  [t('healthNotes'), healthProfile.notes],
                ] as Array<[string, string | null]>
              ).map(([label, value]) => (
                <tr key={label} className="border-b border-gray-300">
                  <th className="py-1.5 pe-4 text-start font-semibold">{label}</th>
                  <td className="py-1.5">{value || t('notRecorded')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      {alerts.length > 0 ? (
        <section className="mt-5">
          <h2 className="text-base font-black">{t('alertsTitle')}</h2>
          <ul className="mt-2 list-disc space-y-1 ps-5 text-sm">
            {alerts.map((alert, index) => (
              <li key={`${alert.type}-${index}`}>
                <strong>{alert.title}</strong>
                {alert.detail ? ` — ${alert.detail}` : ''}
                {alert.date ? ` (${fmtDate(alert.date)})` : ''}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-5">
        <h2 className="text-base font-black">{t('printTimeline')}</h2>
        {timelineItems.length === 0 ? (
          <p className="mt-2 text-sm">{t('timelineEmpty')}</p>
        ) : (
          <table className="mt-2 w-full border-collapse text-sm">
            <tbody>
              {timelineItems.map((item) => (
                <tr key={item.id} className="border-b border-gray-300 align-top">
                  <td className="whitespace-nowrap py-1.5 pe-4">{fmtDate(item.at)}</td>
                  <td className="py-1.5">
                    <strong>{item.title}</strong>
                    {item.detail ? <span className="block text-xs">{item.detail}</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

export default StudentPrintView;
