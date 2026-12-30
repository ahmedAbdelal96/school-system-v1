'use client';

import React, { useState } from 'react';
import { useLocale } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Link } from '@/i18n/navigation';
import { Search, Filter, Calendar, ShieldAlert, ChevronLeft, ChevronRight, Eye, RefreshCw } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import NativeSelect from '@/components/ui/native-select';
import DatePicker from '@/components/ui/date-picker';
import { ComplaintStatusBadge } from './ComplaintStatusBadge';
import { ComplaintCategoryBadge } from './ComplaintCategoryBadge';
import { useComplaintCategories, useManagementComplaints } from '../hooks/use-complaints';
import { ComplaintStatus } from '../types/complaints';

export function ManagementComplaintsList() {
  const locale = useLocale();
  const isAr = locale === 'ar';

  // Seed the status filter from the URL ("school day" complaints card).
  const searchParams = useSearchParams();
  const seededStatus = searchParams.get('status');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ComplaintStatus | ''>(
    (['SUBMITTED', 'UNDER_REVIEW', 'RESOLVED', 'REJECTED'] as string[]).includes(seededStatus ?? '')
      ? (seededStatus as ComplaintStatus)
      : '',
  );
  const [categoryFilter, setCategoryFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const { data: categories = [] } = useComplaintCategories();

  const { data, isLoading, isError, error, refetch } = useManagementComplaints({
    search: search ? search.trim() : undefined,
    status: statusFilter ? statusFilter : undefined,
    categoryId: categoryFilter ? categoryFilter : undefined,
    fromDate: fromDate ? fromDate : undefined,
    toDate: toDate ? toDate : undefined,
    page,
    limit: 15,
  });

  const isForbidden = isError && (error as any)?.response?.status === 403;

  if (isForbidden) {
    return (
      <div className="rounded-2xl border border-border-strong bg-surface-primary p-12 text-center text-text-secondary flex flex-col items-center justify-center gap-3">
        <ShieldAlert className="h-10 w-10 text-amber-600" />
        <h3 className="text-base font-bold text-text-primary">
          {isAr ? 'غير مصرح باستعراض إدارة الشكاوى' : 'Complaints Management Restricted'}
        </h3>
          <p className="text-xs max-w-md">
            {isAr
            ? 'لا تملك الصلاحية اللازمة لاستعراض وإدارة الشكاوى. تواصل مع مسؤول النظام إذا كنت تحتاج إلى الوصول.'
            : 'You do not have permission to access complaints management. Contact your administrator if access is required.'}
          </p>
      </div>
    );
  }

  const complaints = data?.data || [];
  const meta = data?.meta || { total: 0, page: 1, limit: 15, totalPages: 1 };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-text-primary tracking-tight">
            {isAr ? 'إدارة شكاوى واقتراحات المدرسة' : 'Complaints Management Workspace'}
          </h1>
          <p className="text-xs text-text-secondary mt-0.5">
            {isAr
              ? 'متابعة الشكاوى المقدمة من أولياء الأمور والطلاب والكادر، وتعيين الحالات والردود'
              : 'Review, process, and respond to incoming complaints and feedback'}
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={() => refetch()} startIcon={<RefreshCw className="h-4 w-4" />}>
          {isAr ? 'تحديث البيانات' : 'Refresh Data'}
        </Button>
      </div>

      {/* Management Filters Bar */}
      <div className="rounded-2xl border border-border-strong bg-surface-primary p-4 shadow-theme-xs space-y-3">
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
          {/* Search */}
          <div>
            <label className="text-[11px] font-semibold block text-text-secondary mb-1">
              {isAr ? 'البحث بالموضوع / التفاصيل' : 'Search Subject / Details'}
            </label>
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={isAr ? 'ابحث هنا…' : 'Search…'}
            />
          </div>

          {/* Status Filter */}
          <div>
            <label className="text-[11px] font-semibold block text-text-secondary mb-1">
              {isAr ? 'الحالة' : 'Status'}
            </label>
            <NativeSelect
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as ComplaintStatus | '');
                setPage(1);
              }}
            >
              <option value="">{isAr ? 'جميع الحالات' : 'All Statuses'}</option>
              <option value="SUBMITTED">{isAr ? 'مُقدمة (Submitted)' : 'Submitted'}</option>
              <option value="UNDER_REVIEW">{isAr ? 'قيد المراجعة (Under Review)' : 'Under Review'}</option>
              <option value="RESOLVED">{isAr ? 'تم الحل (Resolved)' : 'Resolved'}</option>
              <option value="REJECTED">{isAr ? 'مرفوضة (Rejected)' : 'Rejected'}</option>
            </NativeSelect>
          </div>

          {/* Category Filter */}
          <div>
            <label className="text-[11px] font-semibold block text-text-secondary mb-1">
              {isAr ? 'التصنيف' : 'Category'}
            </label>
            <NativeSelect
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">{isAr ? 'جميع التصنيفات' : 'All Categories'}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {isAr && c.nameAr ? c.nameAr : c.name}
                </option>
              ))}
            </NativeSelect>
          </div>

          {/* Date Range: From Date */}
          <div>
            <label className="text-[11px] font-semibold block text-text-secondary mb-1">
              {isAr ? 'من تاريخ' : 'From Date'}
            </label>
            <DatePicker
              value={fromDate}
              onChange={(val) => {
                setFromDate(val);
                setPage(1);
              }}
            />
          </div>
        </div>
      </div>

      {/* Main Management Table */}
      <div className="rounded-2xl border border-border-strong bg-surface-primary shadow-theme-xs overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-xs text-text-secondary space-y-3">
            <div className="h-6 w-36 bg-surface-tertiary rounded animate-pulse mx-auto" />
            <p>{isAr ? 'جاري تحميل جدول الشكاوى…' : 'Loading management complaints…'}</p>
          </div>
        ) : complaints.length === 0 ? (
          <div className="p-12 text-center text-xs text-text-secondary space-y-2">
            <p className="font-semibold">{isAr ? 'لا توجد شكاوى مطابقة للبحث أو التصفية' : 'No complaints matched the criteria'}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-surface-tertiary border-b border-border-light text-text-secondary font-semibold">
                <tr>
                  <th className="px-4 py-3 text-start">{isAr ? 'رقم الشكوى' : 'Complaint #'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'مقدم الشكوى' : 'Creator'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'التصنيف' : 'Category'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'الموضوع' : 'Subject'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'تاريخ التقديم' : 'Created Date'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'الإجراءات' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-light text-text-primary">
                {complaints.map((item) => (
                  <tr key={item.id} className="hover:bg-surface-tertiary/50 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold text-primary">
                      #{item.id.slice(0, 8)}
                    </td>
                    <td className="px-4 py-3 font-medium">
                      {isAr && item.creator?.nameAr ? item.creator.nameAr : item.creator?.fullName || '—'}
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
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/complaints/manage/${item.id}`}
                        className="inline-flex items-center gap-1 text-primary hover:underline font-semibold"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>{isAr ? 'إدارة وتفاصيل' : 'Manage'}</span>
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
    </div>
  );
}

export default ManagementComplaintsList;
