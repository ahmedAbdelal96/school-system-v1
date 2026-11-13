'use client';

import React from 'react';
import { useLocale } from 'next-intl';
import { ComplaintDetail, ComplaintHistoryItem, ComplaintPublicResponse, ComplaintInternalNote } from '../types/complaints';
import { ComplaintStatusBadge } from './ComplaintStatusBadge';
import { Clock, MessageSquare, Shield, CheckCircle2, AlertCircle, FileText, User } from 'lucide-react';

interface ComplaintTimelineProps {
  complaint: ComplaintDetail;
  isManagement?: boolean;
}

export function ComplaintTimeline({ complaint, isManagement = false }: ComplaintTimelineProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const history = complaint.history || [];
  const responses = complaint.publicResponses || [];
  const internalNotes = isManagement ? complaint.internalNotes || [] : [];

  return (
    <div className="space-y-6">
      <div className="relative border-s border-border-strong ms-3 space-y-6">
        {/* Created Step */}
        <div className="mb-6 ms-6">
          <span className="absolute -left-3.5 flex h-7 w-7 items-center justify-center rounded-full bg-blue-100 text-blue-700 ring-8 ring-surface-primary dark:bg-blue-900/50 dark:text-blue-300">
            <Clock className="h-3.5 w-3.5" />
          </span>
          <div className="rounded-2xl border border-border-light bg-surface-primary p-4 shadow-theme-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-bold text-text-primary text-xs">
                {isAr ? 'تم تقديم الشكوى' : 'Complaint Submitted'}
              </span>
              <span className="text-[11px] text-text-secondary">
                {new Date(complaint.createdAt).toLocaleString(isAr ? 'ar-EG' : 'en-US')}
              </span>
            </div>
            <p className="text-xs text-text-secondary">
              {isAr
                ? `تم تقديم الشكوى بواسطة: ${complaint.creator?.nameAr || complaint.creator?.fullName || 'المستخدم'}`
                : `Submitted by: ${complaint.creator?.fullName || 'User'}`}
            </p>
          </div>
        </div>

        {/* Timeline Events / History */}
        {history
          .filter((h) => h.action !== 'CREATED')
          .map((item) => (
            <div key={item.id} className="mb-6 ms-6">
              <span className="absolute -left-3.5 flex h-7 w-7 items-center justify-center rounded-full bg-amber-100 text-amber-700 ring-8 ring-surface-primary dark:bg-amber-900/50 dark:text-amber-300">
                <AlertCircle className="h-3.5 w-3.5" />
              </span>
              <div className="rounded-2xl border border-border-light bg-surface-primary p-4 shadow-theme-xs space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-text-primary text-xs">
                      {isAr ? 'تغيير حالة الشكوى' : 'Status Update'}
                    </span>
                    <ComplaintStatusBadge status={item.newStatus} />
                  </div>
                  <span className="text-[11px] text-text-secondary">
                    {new Date(item.createdAt).toLocaleString(isAr ? 'ar-EG' : 'en-US')}
                  </span>
                </div>

                {item.reason && (
                  <div className="rounded-xl bg-surface-tertiary p-3 text-xs text-text-primary border border-border-light">
                    <span className="font-semibold block mb-0.5 text-text-secondary">
                      {isAr ? 'السبب / التفاصيل:' : 'Reason / Details:'}
                    </span>
                    <p className="leading-relaxed">{item.reason}</p>
                  </div>
                )}

                {isManagement && item.performer && (
                  <p className="text-[11px] text-text-secondary flex items-center gap-1 pt-1">
                    <User className="h-3 w-3" />
                    <span>
                      {isAr
                        ? `بواسطة: ${item.performer.nameAr || item.performer.fullName}`
                        : `By: ${item.performer.fullName}`}
                    </span>
                  </p>
                )}
              </div>
            </div>
          ))}

        {/* Public Responses */}
        {responses.map((resp) => (
          <div key={resp.id} className="mb-6 ms-6">
            <span className="absolute -left-3.5 flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 ring-8 ring-surface-primary dark:bg-emerald-900/50 dark:text-emerald-300">
              <MessageSquare className="h-3.5 w-3.5" />
            </span>
            <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 dark:bg-emerald-950/20 p-4 shadow-theme-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-emerald-900 dark:text-emerald-300 text-xs flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span>{isAr ? 'رد رسمي من الإدارة' : 'Official Management Response'}</span>
                </span>
                <span className="text-[11px] text-text-secondary">
                  {new Date(resp.createdAt).toLocaleString(isAr ? 'ar-EG' : 'en-US')}
                </span>
              </div>
              <p className="text-xs text-text-primary leading-relaxed whitespace-pre-wrap">{resp.response}</p>
            </div>
          </div>
        ))}

        {/* Internal Notes (Management Only) */}
        {isManagement &&
          internalNotes.map((note) => (
            <div key={note.id} className="mb-6 ms-6">
              <span className="absolute -left-3.5 flex h-7 w-7 items-center justify-center rounded-full bg-purple-100 text-purple-700 ring-8 ring-surface-primary dark:bg-purple-900/50 dark:text-purple-300">
                <Shield className="h-3.5 w-3.5" />
              </span>
              <div className="rounded-2xl border border-purple-200/80 bg-purple-50/40 dark:bg-purple-950/20 p-4 shadow-theme-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-purple-900 dark:text-purple-300 text-xs flex items-center gap-1.5">
                    <Shield className="h-3.5 w-3.5 text-purple-600" />
                    <span>{isAr ? 'ملاحظة داخلية للإدارة (سرية)' : 'Internal Management Note (Confidential)'}</span>
                  </span>
                  <span className="text-[11px] text-text-secondary">
                    {new Date(note.createdAt).toLocaleString(isAr ? 'ar-EG' : 'en-US')}
                  </span>
                </div>
                <p className="text-xs text-text-primary leading-relaxed whitespace-pre-wrap">{note.note}</p>
                {note.creator && (
                  <p className="text-[11px] text-purple-700 dark:text-purple-400 font-medium pt-1">
                    {isAr
                      ? `الكاتب: ${note.creator.nameAr || note.creator.fullName}`
                      : `Author: ${note.creator.fullName}`}
                  </p>
                )}
              </div>
            </div>
          ))}
      </div>
    </div>
  );
}

export default ComplaintTimeline;
