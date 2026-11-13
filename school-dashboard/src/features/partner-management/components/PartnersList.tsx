'use client';

import React, { useState } from 'react';
import { useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Search, Plus, Filter, Building2, Tag, Eye, RefreshCw, Phone, Mail, Globe } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import NativeSelect from '@/components/ui/native-select';
import { PartnerStatusBadge } from './PartnerStatusBadge';
import { CreatePartnerModal } from './CreatePartnerModal';
import { usePartners } from '../hooks/use-partner-management';
import { PartnerStatus } from '../types/partner-management';

export function PartnersList() {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<PartnerStatus | ''>('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const { data: partners = [], isLoading, isError, error, refetch } = usePartners(search);

  // Client-side status filter over server results
  const filteredPartners = partners.filter((p) => {
    if (!statusFilter) return true;
    return p.status === statusFilter;
  });

  return (
    <div className="space-y-6">
      {/* Top Header & Actions */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-text-primary tracking-tight">
            {isAr ? 'إدارة الشركاء والرعاة (Partner Management)' : 'Partner Management'}
          </h1>
          <p className="text-xs text-text-secondary mt-0.5">
            {isAr
              ? 'إدارة عقود وعلاقات الشركاء الخارجيين، العروض، الاستفادة، والتسويات المالية'
              : 'Manage external partner relationships, commercial offers, redemptions, and settlements'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            startIcon={<RefreshCw className="h-4 w-4" />}
          >
            {isAr ? 'تحديث' : 'Refresh'}
          </Button>
          <Button
            variant="primary"
            onClick={() => setIsCreateModalOpen(true)}
            startIcon={<Plus className="h-4 w-4" />}
          >
            {isAr ? 'إضافة شريك جديد' : 'Onboard Partner'}
          </Button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="rounded-2xl border border-border-strong bg-surface-primary p-4 shadow-theme-xs flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3 flex-wrap flex-1">
          {/* Search Input */}
          <div className="w-full sm:w-64">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isAr ? 'ابحث باسم الشريك…' : 'Search partner name…'}
            />
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-2 text-xs">
            <Filter className="h-4 w-4 text-text-secondary" />
            <NativeSelect
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as PartnerStatus | '')}
              className="w-44 text-xs"
            >
              <option value="">{isAr ? 'جميع حالات الشركاء' : 'All Partner Statuses'}</option>
              <option value="PROSPECT">{isAr ? 'محتمل (Prospect)' : 'Prospect'}</option>
              <option value="ONBOARDING">{isAr ? 'قيد الإعداد' : 'Onboarding'}</option>
              <option value="PENDING_APPROVAL">{isAr ? 'في انتظار الاعتماد' : 'Pending Approval'}</option>
              <option value="SUBMITTED">{isAr ? 'تم التقديم' : 'Submitted'}</option>
              <option value="APPROVED">{isAr ? 'معتمد' : 'Approved'}</option>
              <option value="ACTIVATED">{isAr ? 'نشط ومُفعل' : 'Active'}</option>
              <option value="SUSPENDED">{isAr ? 'موقوف موقتاً' : 'Suspended'}</option>
              <option value="CLOSED">{isAr ? 'مغلق' : 'Closed'}</option>
            </NativeSelect>
          </div>
        </div>

        <span className="text-xs text-text-secondary font-medium">
          {isAr ? `إجمالي الشركاء: ${filteredPartners.length}` : `Total partners: ${filteredPartners.length}`}
        </span>
      </div>

      {/* Partners DataTable */}
      <div className="rounded-2xl border border-border-strong bg-surface-primary shadow-theme-xs overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-xs text-text-secondary space-y-3">
            <div className="h-6 w-36 bg-surface-tertiary rounded animate-pulse mx-auto" />
            <p>{isAr ? 'جاري تحميل قائمة الشركاء…' : 'Loading partners list…'}</p>
          </div>
        ) : isError ? (
          <div className="p-12 text-center text-xs text-red-600 space-y-2">
            <p className="font-semibold">
              {(error as any)?.response?.data?.message || (isAr ? 'حدث خطأ أثناء تحميل بيانات الشركاء' : 'Error loading partners')}
            </p>
          </div>
        ) : filteredPartners.length === 0 ? (
          <div className="p-12 text-center text-xs text-text-secondary space-y-3">
            <Building2 className="h-10 w-10 text-text-secondary mx-auto opacity-40" />
            <p className="font-bold text-sm text-text-primary">
              {isAr ? 'لا يوجد شركاء مسجلين' : 'No partners found'}
            </p>
            <p className="max-w-sm mx-auto">
              {isAr
                ? 'لم يتم العثور على شركاء مطبقين لمعايير البحث. يمكنك إضافة شريك جديد بالضغط على الزر أعلاه.'
                : 'No partners matched your search query.'}
            </p>
            <Button variant="outline" size="sm" onClick={() => setIsCreateModalOpen(true)}>
              {isAr ? 'إضافة أول شريك' : 'Onboard First Partner'}
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-surface-tertiary border-b border-border-light text-text-secondary font-semibold">
                <tr>
                  <th className="px-4 py-3 text-start">{isAr ? 'اسم الشريك Business' : 'Partner Business Name'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'النشاط/التصنيف' : 'Business Type'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'مسؤول التواصل' : 'Contact Person'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'الحالة الحالية' : 'Status'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'العروض النشطة' : 'Offers'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'تاريخ الإنشاء' : 'Created Date'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'التفاصيل' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-light text-text-primary">
                {filteredPartners.map((partner) => (
                  <tr key={partner.id} className="hover:bg-surface-tertiary/50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="space-y-0.5">
                        <Link
                          href={`/admin/partner-management/${partner.id}`}
                          className="font-bold text-primary hover:underline text-xs block"
                        >
                          {partner.displayName || partner.businessName}
                        </Link>
                        {partner.legalName && partner.legalName !== partner.businessName && (
                          <span className="text-[11px] text-text-secondary block">
                            {partner.legalName}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-tertiary font-medium text-text-secondary border border-border-light text-[11px]">
                        <Tag className="h-3 w-3" />
                        <span>{partner.businessType || 'General'}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="space-y-0.5 text-[11px]">
                        <p className="font-semibold text-text-primary">
                          {partner.primaryContactName || '—'}
                        </p>
                        {partner.contactPhone && (
                          <p className="text-text-secondary flex items-center gap-1">
                            <Phone className="h-3 w-3" />
                            <span>{partner.contactPhone}</span>
                          </p>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <PartnerStatusBadge status={partner.status} />
                    </td>
                    <td className="px-4 py-3 font-semibold text-text-primary">
                      {partner._count?.offers ?? partner.offersCount ?? 0} {isAr ? 'عرض' : 'offers'}
                    </td>
                    <td className="px-4 py-3 text-text-secondary">
                      {new Date(partner.createdAt).toLocaleDateString(isAr ? 'ar-EG' : 'en-US')}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/partner-management/${partner.id}`}
                        className="inline-flex items-center gap-1 text-primary hover:underline font-semibold"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>{isAr ? 'مساحة العمل' : 'Workspace'}</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Onboard Modal */}
      <CreatePartnerModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />
    </div>
  );
}

export default PartnersList;
