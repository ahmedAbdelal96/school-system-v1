'use client';

import React, { useState } from 'react';
import { useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Plus, Filter, Calendar, MessageSquare, ChevronLeft, ChevronRight, Eye } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import NativeSelect from '@/components/ui/native-select';
import { ComplaintStatusBadge } from './ComplaintStatusBadge';
import { ComplaintCategoryBadge } from './ComplaintCategoryBadge';
import { CreateComplaintModal } from './CreateComplaintModal';
import { useMyComplaints } from '../hooks/use-complaints';
import { ComplaintStatus } from '../types/complaints';

export function MyComplaintsList() {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const [statusFilter, setStatusFilter] = useState<ComplaintStatus | ''>('');
  const [page, setPage] = useState(1);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const { data, isLoading, isError, error } = useMyComplaints({
    status: statusFilter ? statusFilter : undefined,
    page,
    limit: 10,
  });

  const complaints = data?.data || [];
  const meta = data?.meta || { total: 0, page: 1, limit: 10, totalPages: 1 };

  return (
    <div className="space-y-6">
      {/* Header & Primary Action */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-text-primary tracking-tight">
            {isAr ? 'شكاواي واقتراحاتي' : 'My Complaints & Feedback'}
          </h1>
          <p className="text-xs text-text-secondary mt-0.5">
            {isAr
              ? 'متابعة وتتبع حالة الشكاوى والملاحظات التي قمت بتقديمها للمدرسة'
              : 'Track and review status updates for your submitted complaints'}
          </p>
        </div>

        <Button
          variant="primary"
          onClick={() => setIsCreateModalOpen(true)}
          startIcon={<Plus className="h-4 w-4" />}
        >
          {isAr ? 'تقديم شكوى جديدة' : 'Submit Complaint'}
        </Button>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-border-strong bg-surface-primary p-4 shadow-theme-xs flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-2 text-xs">
          <Filter className="h-4 w-4 text-text-secondary" />
          <span className="font-semibold text-text-primary">{isAr ? 'تصفية حسب الحالة:' : 'Filter by Status:'}</span>
          <NativeSelect
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as ComplaintStatus | '');
              setPage(1);
            }}
            className="w-40 text-xs"
          >
            <option value="">{isAr ? 'جميع الحالات' : 'All Statuses'}</option>
            <option value="SUBMITTED">{isAr ? 'مُقدمة (Submitted)' : 'Submitted'}</option>
            <option value="UNDER_REVIEW">{isAr ? 'قيد المراجعة (Under Review)' : 'Under Review'}</option>
            <option value="RESOLVED">{isAr ? 'تم الحل (Resolved)' : 'Resolved'}</option>
            <option value="REJECTED">{isAr ? 'مرفوضة (Rejected)' : 'Rejected'}</option>
          </NativeSelect>
        </div>

        <span className="text-xs text-text-secondary">
          {isAr ? `إجمالي الشكاوى: ${meta.total}` : `Total complaints: ${meta.total}`}
        </span>
      </div>

      {/* Main Table / View */}
      <div className="rounded-2xl border border-border-strong bg-surface-primary shadow-theme-xs overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-xs text-text-secondary space-y-3">
            <div className="h-6 w-36 bg-surface-tertiary rounded animate-pulse mx-auto" />
            <p>{isAr ? 'جاري تحميل قائمة الشكاوى…' : 'Loading complaints list…'}</p>
          </div>
        ) : isError ? (
          <div className="p-12 text-center text-xs text-red-600 space-y-2">
            <p className="font-semibold">
              {isAr ? 'تعذر تحميل الشكاوى. حاول مرة أخرى أو تواصل مع مسؤول النظام.' : 'Complaints could not be loaded. Try again or contact your administrator.'}
            </p>
          </div>
        ) : complaints.length === 0 ? (
          <div className="p-12 text-center text-xs text-text-secondary space-y-3 border-b border-border-light">
            <MessageSquare className="h-10 w-10 text-text-secondary mx-auto opacity-40" />
            <p className="font-bold text-sm text-text-primary">
              {isAr ? 'لا توجد شكاوى حتى الآن' : 'No complaints yet'}
            </p>
            <p className="max-w-sm mx-auto">
              {isAr
                ? 'لم تقم بتقديم أي شكاوى أو اقتراحات بعد. يمكنك تقديم شكوى جديدة بالضغط على الزر أعلاه.'
                : 'You have not submitted any complaints or feedback yet.'}
            </p>
            <Button variant="outline" size="sm" onClick={() => setIsCreateModalOpen(true)}>
              {isAr ? 'تقديم أول شكوى' : 'Submit First Complaint'}
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-surface-tertiary border-b border-border-light text-text-secondary font-semibold">
                <tr>
                  <th className="px-4 py-3 text-start">{isAr ? 'رقم الشكوى' : 'Complaint #'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'التصنيف' : 'Category'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'الموضوع' : 'Subject'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'تاريخ التقديم' : 'Created Date'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'آخر تحديث' : 'Last Update'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'التفاصيل' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-light text-text-primary">
                {complaints.map((item) => (
                  <tr key={item.id} className="hover:bg-surface-tertiary/50 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold text-primary">
                      #{item.id.slice(0, 8)}
                    </td>
                    <td className="px-4 py-3">
                      <ComplaintCategoryBadge category={item.category} />
                    </td>
                    <td className="px-4 py-3 font-bold text-text-primary max-w-xs truncate">
                      {item.subject}
                    </td>
                    <td className="px-4 py-3">
                      <ComplaintStatusBadge status={item.status} />
                    </td>
                    <td className="px-4 py-3 text-text-secondary">
                      {new Date(item.createdAt).toLocaleDateString(isAr ? 'ar-EG' : 'en-US')}
                    </td>
                    <td className="px-4 py-3 text-text-secondary">
                      {new Date(item.updatedAt).toLocaleDateString(isAr ? 'ar-EG' : 'en-US')}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/complaints/${item.id}`}
                        className="inline-flex items-center gap-1 text-primary hover:underline font-semibold"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>{isAr ? 'عرض' : 'View'}</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {meta.totalPages > 1 && (
          <div className="flex items-center justify-between p-4 border-t border-border-light bg-surface-primary text-xs">
            <span className="text-text-secondary">
              {isAr
                ? `عرض الصفحة ${meta.page} من ${meta.totalPages}`
                : `Showing page ${meta.page} of ${meta.totalPages}`}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronRight className="h-4 w-4 ltr:rotate-180" />
                <span>{isAr ? 'السابق' : 'Previous'}</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= meta.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                <span>{isAr ? 'التالي' : 'Next'}</span>
                <ChevronLeft className="h-4 w-4 ltr:rotate-180" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Submit Modal */}
      <CreateComplaintModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />
    </div>
  );
}

export default MyComplaintsList;
