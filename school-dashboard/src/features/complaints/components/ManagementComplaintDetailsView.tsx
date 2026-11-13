'use client';

import React, { useState } from 'react';
import { useLocale } from 'next-intl';
import { toast } from 'sonner';
import { Link } from '@/i18n/navigation';
import {
  ArrowRight,
  ArrowLeft,
  Calendar,
  Paperclip,
  ExternalLink,
  User,
  Shield,
  MessageSquare,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Clock,
  Send,
  Lock,
} from 'lucide-react';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import NativeSelect from '@/components/ui/native-select';
import { ComplaintStatusBadge } from './ComplaintStatusBadge';
import { ComplaintCategoryBadge } from './ComplaintCategoryBadge';
import { ComplaintTimeline } from './ComplaintTimeline';
import { openAuthenticatedUpload } from '@/lib/api/uploads-storage';
import {
  useManagementComplaint,
  useChangeComplaintStatus,
  useAddPublicResponse,
  useAddInternalNote,
} from '../hooks/use-complaints';
import { ComplaintStatus } from '../types/complaints';

interface ManagementComplaintDetailsViewProps {
  id: string;
}

export function ManagementComplaintDetailsView({ id }: ManagementComplaintDetailsViewProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const { data: complaint, isLoading, isError, error } = useManagementComplaint(id);

  const changeStatusMutation = useChangeComplaintStatus();
  const addResponseMutation = useAddPublicResponse();
  const addNoteMutation = useAddInternalNote();

  // Status Change State
  const [targetStatus, setTargetStatus] = useState<ComplaintStatus | ''>('');
  const [statusReason, setStatusReason] = useState('');
  const [resolvePublicResponse, setResolvePublicResponse] = useState('');

  // Forms State
  const [publicResponseInput, setPublicResponseInput] = useState('');
  const [internalNoteInput, setInternalNoteInput] = useState('');

  if (isLoading) {
    return (
      <div className="p-12 text-center text-xs text-text-secondary space-y-3">
        <div className="h-6 w-48 bg-surface-tertiary rounded animate-pulse mx-auto" />
        <p>{isAr ? 'جاري تحميل تفاصيل الشكوى للإدارة…' : 'Loading complaint management details…'}</p>
      </div>
    );
  }

  if (isError || !complaint) {
    return (
      <div className="p-12 text-center text-xs text-red-600 space-y-3 bg-surface-primary border border-border-strong rounded-2xl">
        <p className="font-semibold">
          {isAr ? 'تعذر تحميل الشكوى أو لا تملك صلاحية الوصول إليها.' : 'The complaint could not be loaded or you do not have access to it.'}
        </p>
        <Link href="/admin/complaints/manage">
          <Button variant="outline" size="sm">
            {isAr ? 'العودة إلى جدول الشكاوى' : 'Back to Complaints Workspace'}
          </Button>
        </Link>
      </div>
    );
  }

  const BackIcon = isAr ? ArrowRight : ArrowLeft;
  const currentStatus = complaint.status;

  // Allowed transitions
  const allowedNextStatuses: ComplaintStatus[] = complaint.allowedActions || [];

  const handleStatusSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetStatus) return;

    if (targetStatus === 'REJECTED' && !statusReason.trim()) {
      toast.error(isAr ? 'سبب الرفض مطلوب عند رفض الشكوى' : 'Rejection reason is required');
      return;
    }

    if (targetStatus === 'RESOLVED' && !resolvePublicResponse.trim()) {
      toast.error(isAr ? 'الرد الرسمي العلني مطلوب عند إغلاق وحل الشكوى' : 'Public response is required to resolve complaint');
      return;
    }

    try {
      await changeStatusMutation.mutateAsync({
        id,
        payload: {
          status: targetStatus,
          reason: statusReason.trim() || undefined,
          publicResponse: targetStatus === 'RESOLVED' ? resolvePublicResponse.trim() : undefined,
        },
      });

      toast.success(isAr ? 'تم تحديث حالة الشكوى بنجاح' : 'Complaint status updated successfully');
      setTargetStatus('');
      setStatusReason('');
      setResolvePublicResponse('');
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      const errorStr = Array.isArray(msg) ? msg.join(', ') : msg;
      toast.error(errorStr || (isAr ? 'فشل تحديث الحالة' : 'Failed to update status'));
    }
  };

  const handlePublicResponseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!publicResponseInput.trim()) return;

    try {
      await addResponseMutation.mutateAsync({
        id,
        payload: { response: publicResponseInput.trim() },
      });

      toast.success(isAr ? 'تم إضافة الرد الرسمي بنجاح' : 'Public response added successfully');
      setPublicResponseInput('');
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      const errorStr = Array.isArray(msg) ? msg.join(', ') : msg;
      toast.error(errorStr || (isAr ? 'فشل إضافة الرد الرسمي' : 'Failed to add public response'));
    }
  };

  const handleInternalNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!internalNoteInput.trim()) return;

    try {
      await addNoteMutation.mutateAsync({
        id,
        payload: { note: internalNoteInput.trim() },
      });

      toast.success(isAr ? 'تم حفظ الملاحظة الداخلية بنجاح' : 'Internal note saved successfully');
      setInternalNoteInput('');
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      const errorStr = Array.isArray(msg) ? msg.join(', ') : msg;
      toast.error(errorStr || (isAr ? 'فشل حفظ الملاحظة الداخلية' : 'Failed to add internal note'));
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-16">
      {/* Navigation Top Bar */}
      <div className="flex items-center justify-between">
        <Link
          href="/admin/complaints/manage"
          className="inline-flex items-center gap-2 text-xs font-semibold text-text-secondary hover:text-text-primary transition-colors"
        >
          <BackIcon className="h-4 w-4" />
          <span>{isAr ? 'العودة إلى جدول الشكاوى' : 'Back to Complaints Workspace'}</span>
        </Link>

        <span className="font-mono text-xs font-bold text-text-secondary">
          #{complaint.id.slice(0, 8)}
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Column: Complaint Metadata & Content (2 Columns on large screen) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Main Content Card */}
          <div className="rounded-2xl border border-border-strong bg-surface-primary p-6 shadow-theme-xs space-y-6">
            <div className="space-y-3 border-b border-border-light pb-4">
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

              {/* Creator Metadata */}
              <div className="flex items-center gap-3 p-3 rounded-xl bg-surface-tertiary/60 border border-border-light text-xs text-text-primary flex-wrap">
                <div className="flex items-center gap-1.5 font-semibold">
                  <User className="h-4 w-4 text-primary" />
                  <span>
                    {isAr ? 'المُقدم:' : 'Creator:'}{' '}
                    {isAr && complaint.creator?.nameAr ? complaint.creator.nameAr : complaint.creator?.fullName || '—'}
                  </span>
                </div>
                {complaint.creator?.email && (
                  <span className="text-text-secondary">({complaint.creator.email})</span>
                )}
              </div>
            </div>

            {/* Description Body */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-text-secondary uppercase tracking-wider">
                {isAr ? 'محتوى الشكوى:' : 'Complaint Content:'}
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
                      <span className="truncate font-semibold max-w-[180px]">
                        {att.upload?.originalName || 'Attachment'}
                      </span>
                      <ExternalLink className="h-3.5 w-3.5 text-primary shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Timeline History Component (Management View: shows internal notes) */}
          <div className="rounded-2xl border border-border-strong bg-surface-primary p-6 shadow-theme-xs space-y-4">
            <h2 className="text-sm font-bold text-text-primary border-b border-border-light pb-3">
              {isAr ? 'سجل العمليات والمحادثات الكامل' : 'Complete Complaint Timeline & Notes'}
            </h2>
            <ComplaintTimeline complaint={complaint} isManagement={true} />
          </div>
        </div>

        {/* Right Column: Management Actions Panel */}
        <div className="space-y-6">
          {/* 1. Change Status Action Card */}
          <div className="rounded-2xl border border-border-strong bg-surface-primary p-5 shadow-theme-xs space-y-4">
            <h3 className="text-sm font-bold text-text-primary border-b border-border-light pb-3 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-primary" />
              <span>{isAr ? 'تغيير حالة الشكوى' : 'Update Complaint Status'}</span>
            </h3>

            {allowedNextStatuses.length === 0 ? (
              <div className="p-4 rounded-xl bg-surface-tertiary text-xs text-text-secondary text-center">
                {isAr
                  ? 'تم الوصول إلى الحالة النهائية للشكوى (مغلقة).'
                  : 'Complaint has reached final status state.'}
              </div>
            ) : (
              <form onSubmit={handleStatusSubmit} className="space-y-3 text-xs">
                <div>
                  <label className="font-semibold block mb-1">
                    {isAr ? 'الحالة التالية المتاحة' : 'Target Next Status'}
                  </label>
                  <NativeSelect
                    value={targetStatus}
                    onChange={(e) => setTargetStatus(e.target.value as ComplaintStatus)}
                    required
                  >
                    <option value="">{isAr ? 'اختر الحالة الجديدة…' : 'Select next status…'}</option>
                    {allowedNextStatuses.map((st) => (
                      <option key={st} value={st}>
                        {st === 'UNDER_REVIEW'
                          ? isAr
                            ? 'بدء المراجعة (UNDER_REVIEW)'
                            : 'Start Review'
                          : st === 'RESOLVED'
                          ? isAr
                            ? 'تم الحل وإغلاق (RESOLVED)'
                            : 'Resolve Complaint'
                          : isAr
                          ? 'رفض الشكوى (REJECTED)'
                          : 'Reject Complaint'}
                      </option>
                    ))}
                  </NativeSelect>
                </div>

                {targetStatus === 'REJECTED' && (
                  <div>
                    <label className="font-semibold block mb-1 text-red-600">
                      {isAr ? 'سبب الرفض (مطلوب) *' : 'Rejection Reason (Required) *'}
                    </label>
                    <textarea
                      value={statusReason}
                      onChange={(e) => setStatusReason(e.target.value)}
                      placeholder={isAr ? 'اكتب سبب رفض الشكوى هنا…' : 'Provide clear rejection reason…'}
                      rows={3}
                      className="w-full rounded-xl border border-red-300 bg-surface-primary p-2.5 text-xs text-text-primary focus:outline-none focus:ring-1 focus:ring-red-500"
                      required
                    />
                  </div>
                )}

                {targetStatus === 'RESOLVED' && (
                  <div>
                    <label className="font-semibold block mb-1 text-emerald-600">
                      {isAr ? 'الرد الرسمي للعميل (مطلوب) *' : 'Public Official Response (Required) *'}
                    </label>
                    <textarea
                      value={resolvePublicResponse}
                      onChange={(e) => setResolvePublicResponse(e.target.value)}
                      placeholder={isAr ? 'اكتب الرد الرسمي النهائي الموجه لمقدم الشكوى…' : 'Write official resolution response…'}
                      rows={3}
                      className="w-full rounded-xl border border-emerald-300 bg-surface-primary p-2.5 text-xs text-text-primary focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      required
                    />
                  </div>
                )}

                <Button
                  variant="primary"
                  type="submit"
                  disabled={!targetStatus || changeStatusMutation.isPending}
                  className="w-full"
                >
                  {changeStatusMutation.isPending
                    ? isAr
                      ? 'جاري الحفظ…'
                      : 'Updating…'
                    : isAr
                    ? 'تطبيق تغيير الحالة'
                    : 'Apply Status Update'}
                </Button>
              </form>
            )}
          </div>

          {/* 2. Add Public Response Action Card */}
          <div className="rounded-2xl border border-border-strong bg-surface-primary p-5 shadow-theme-xs space-y-4">
            <h3 className="text-sm font-bold text-text-primary border-b border-border-light pb-3 flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-emerald-600" />
              <span>{isAr ? 'إضافة رد رسمي علني' : 'Add Public Official Response'}</span>
            </h3>
            <p className="text-[11px] text-text-secondary">
              {isAr
                ? 'هذا الرد سيكون يظهر لمُقدم الشكوى في صفحة المتابعة الخاصة به.'
                : 'This response will be visible to the complaint creator.'}
            </p>

            <form onSubmit={handlePublicResponseSubmit} className="space-y-3 text-xs">
              <textarea
                value={publicResponseInput}
                onChange={(e) => setPublicResponseInput(e.target.value)}
                placeholder={isAr ? 'اكتب الرد الرسمي هنا…' : 'Write public response message…'}
                rows={3}
                className="w-full rounded-xl border border-border-strong bg-surface-primary p-2.5 text-xs text-text-primary focus:outline-none focus:ring-1 focus:ring-primary"
                required
              />

              <Button
                variant="outline"
                type="submit"
                disabled={!publicResponseInput.trim() || addResponseMutation.isPending}
                startIcon={<Send className="h-3.5 w-3.5" />}
                className="w-full"
              >
                {addResponseMutation.isPending
                  ? isAr
                    ? 'جاري الإرسال…'
                    : 'Sending…'
                  : isAr
                  ? 'نشر الرد الرسمي'
                  : 'Post Official Response'}
              </Button>
            </form>
          </div>

          {/* 3. Add Internal Note Action Card */}
          <div className="rounded-2xl border border-purple-200/80 bg-purple-50/30 dark:bg-purple-950/20 p-5 shadow-theme-xs space-y-4">
            <h3 className="text-sm font-bold text-purple-900 dark:text-purple-300 border-b border-purple-200/80 pb-3 flex items-center gap-2">
              <Lock className="h-4 w-4 text-purple-600" />
              <span>{isAr ? 'إضافة ملاحظة داخلية سرية' : 'Add Confidential Internal Note'}</span>
            </h3>
            <p className="text-[11px] text-text-secondary">
              {isAr
                ? 'الملاحظات الداخلية تظهر لفريق الإدارة فقط، ولا تظهر إطلاقًا لمُقدم الشكوى.'
                : 'Internal notes are visible ONLY to management staff.'}
            </p>

            <form onSubmit={handleInternalNoteSubmit} className="space-y-3 text-xs">
              <textarea
                value={internalNoteInput}
                onChange={(e) => setInternalNoteInput(e.target.value)}
                placeholder={isAr ? 'اكتب ملاحظة الفريق الداخلي هنا…' : 'Write internal team note…'}
                rows={3}
                className="w-full rounded-xl border border-purple-300 bg-surface-primary p-2.5 text-xs text-text-primary focus:outline-none focus:ring-1 focus:ring-purple-500"
                required
              />

              <Button
                variant="primary"
                type="submit"
                disabled={!internalNoteInput.trim() || addNoteMutation.isPending}
                startIcon={<Shield className="h-3.5 w-3.5" />}
                className="w-full bg-purple-600 hover:bg-purple-700 text-white"
              >
                {addNoteMutation.isPending
                  ? isAr
                    ? 'جاري الحفظ…'
                    : 'Saving…'
                  : isAr
                  ? 'حفظ الملاحظة الداخلية'
                  : 'Save Internal Note'}
              </Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ManagementComplaintDetailsView;
