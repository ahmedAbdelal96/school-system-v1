'use client';

import React from 'react';
import { useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { ArrowRight, ArrowLeft, Calendar, FileText, Paperclip, ExternalLink, User } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import { ComplaintStatusBadge } from './ComplaintStatusBadge';
import { ComplaintCategoryBadge } from './ComplaintCategoryBadge';
import { ComplaintTimeline } from './ComplaintTimeline';
import { useMyComplaint } from '../hooks/use-complaints';
import { openAuthenticatedUpload } from '@/lib/api/uploads-storage';
import { toast } from 'sonner';

interface MyComplaintDetailsViewProps {
  id: string;
}

export function MyComplaintDetailsView({ id }: MyComplaintDetailsViewProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const { data: complaint, isLoading, isError, error } = useMyComplaint(id);

  if (isLoading) {
    return (
      <div className="p-12 text-center text-xs text-text-secondary space-y-3">
        <div className="h-6 w-48 bg-surface-tertiary rounded animate-pulse mx-auto" />
        <p>{isAr ? 'جاري تحميل تفاصيل الشكوى…' : 'Loading complaint details…'}</p>
      </div>
    );
  }

  if (isError || !complaint) {
    return (
      <div className="p-12 text-center text-xs text-red-600 space-y-3 bg-surface-primary border border-border-strong rounded-2xl">
        <p className="font-semibold">
          {isAr ? 'تعذر تحميل الشكوى أو لا تملك صلاحية الوصول إليها.' : 'The complaint could not be loaded or you do not have access to it.'}
        </p>
        <Link href="/admin/complaints">
          <Button variant="outline" size="sm">
            {isAr ? 'العودة إلى قائم الشكاوى' : 'Back to Complaints'}
          </Button>
        </Link>
      </div>
    );
  }

  const BackIcon = isAr ? ArrowRight : ArrowLeft;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <Link
          href="/admin/complaints"
          className="inline-flex items-center gap-2 text-xs font-semibold text-text-secondary hover:text-text-primary transition-colors"
        >
          <BackIcon className="h-4 w-4" />
          <span>{isAr ? 'العودة إلى قائمة الشكاوى' : 'Back to My Complaints'}</span>
        </Link>

        <span className="font-mono text-xs font-bold text-text-secondary">
          #{complaint.id.slice(0, 8)}
        </span>
      </div>

      {/* Main Details Card */}
      <div className="rounded-2xl border border-border-strong bg-surface-primary p-6 shadow-theme-xs space-y-6">
        {/* Header Title & Badges */}
        <div className="space-y-3 border-b border-border-light pb-5">
          <div className="flex items-center gap-2 flex-wrap">
            <ComplaintStatusBadge status={complaint.status} />
            <ComplaintCategoryBadge category={complaint.category} />
            <span className="text-xs text-text-secondary flex items-center gap-1 ms-auto">
              <Calendar className="h-3.5 w-3.5" />
              <span>{new Date(complaint.createdAt).toLocaleString(isAr ? 'ar-EG' : 'en-US')}</span>
            </span>
          </div>

          <h1 className="text-xl font-bold text-text-primary tracking-tight">
            {complaint.subject}
          </h1>
        </div>

        {/* Description Body */}
        <div className="space-y-2">
          <h3 className="text-xs font-bold text-text-secondary uppercase tracking-wider">
            {isAr ? 'تفاصيل الشكوى:' : 'Complaint Description:'}
          </h3>
          <div className="rounded-xl bg-surface-tertiary/60 p-4 text-xs text-text-primary leading-relaxed whitespace-pre-wrap border border-border-light">
            {complaint.description}
          </div>
        </div>

        {/* Attachments Section */}
        {complaint.attachments && complaint.attachments.length > 0 && (
          <div className="space-y-2 border-t border-border-light pt-4">
            <h3 className="text-xs font-bold text-text-secondary flex items-center gap-1.5">
              <Paperclip className="h-3.5 w-3.5" />
              <span>{isAr ? 'المرفقات:' : 'Attachments:'}</span>
            </h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {complaint.attachments.map((att) => (
                <button
                  key={att.id}
                  type="button"
                  onClick={async () => {
                    if (!att.upload) return;
                    try {
                      await openAuthenticatedUpload(att.upload.id, att.upload.originalName);
                    } catch (error: any) {
                      toast.error(error?.response?.data?.message || (isAr ? 'تعذر فتح المرفق' : 'Unable to open attachment'));
                    }
                  }}
                  className="flex items-center justify-between p-3 rounded-xl border border-border-light bg-surface-tertiary/40 hover:bg-surface-tertiary transition-colors text-xs text-text-primary"
                >
                  <span className="truncate font-semibold max-w-[200px]">
                    {att.upload?.originalName || 'Attachment'}
                  </span>
                  <ExternalLink className="h-3.5 w-3.5 text-primary shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Timeline Section */}
      <div className="rounded-2xl border border-border-strong bg-surface-primary p-6 shadow-theme-xs space-y-4">
        <h2 className="text-sm font-bold text-text-primary border-b border-border-light pb-3">
          {isAr ? 'سجل المتابعة والردود' : 'Timeline & Management Responses'}
        </h2>
        <ComplaintTimeline complaint={complaint} isManagement={false} />
      </div>
    </div>
  );
}

export default MyComplaintDetailsView;
