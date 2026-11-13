'use client';

import React, { useState } from 'react';
import { useLocale } from 'next-intl';
import { Calculator, Calendar, RefreshCw, Eye, Building2 } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import { SettlementStatusBadge } from './SettlementStatusBadge';
import { FinancialDirectionBadge } from './FinancialDirectionBadge';
import { CalculateSettlementModal } from './CalculateSettlementModal';
import { SettlementDetailsView } from './SettlementDetailsView';
import { useSettlements } from '../hooks/use-partner-management';
import { usePartnerPermissions } from '../hooks/use-partner-permissions';

export function SettlementsList() {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const { data: settlements = [], isLoading, isError, error, refetch } = useSettlements();
  const { hasPermission } = usePartnerPermissions();

  const [isCalculateModalOpen, setIsCalculateModalOpen] = useState(false);
  const [selectedSettlementId, setSelectedSettlementId] = useState<string | null>(null);

  if (selectedSettlementId) {
    return (
      <SettlementDetailsView
        id={selectedSettlementId}
        onBack={() => setSelectedSettlementId(null)}
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-text-primary">
            {isAr ? 'جدول التسويات المالية للشركاء (Settlements Workspace)' : 'Settlements Workspace'}
          </h3>
          <p className="text-xs text-text-secondary">
            {isAr
              ? 'احتساب ومراجعة وعرض تفاصيل ومستحقات التسويات المالية بين المدرسة والشركاء'
              : 'Calculate, review, approve, and audit financial settlements between school and partners'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {hasPermission('partners:settlements:calculate') && <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            startIcon={<RefreshCw className="h-4 w-4" />}
          >
            {isAr ? 'تحديث' : 'Refresh'}
          </Button>}
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsCalculateModalOpen(true)}
            startIcon={<Calculator className="h-4 w-4" />}
          >
            {isAr ? 'احتساب تسوية جديدة' : 'Calculate Settlement'}
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-border-strong bg-surface-primary shadow-theme-xs overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-xs text-text-secondary space-y-2">
            <div className="h-5 w-32 bg-surface-tertiary rounded animate-pulse mx-auto" />
            <p>{isAr ? 'جاري تحميل قائمة التسويات…' : 'Loading settlements…'}</p>
          </div>
        ) : isError ? (
          <div className="p-8 text-center text-xs text-red-600">
            <p>{(error as any)?.response?.data?.message || (isAr ? 'حدث خطأ أثناء تحميل التسويات' : 'Error loading settlements')}</p>
          </div>
        ) : settlements.length === 0 ? (
          <div className="p-8 text-center text-xs text-text-secondary space-y-3">
            <Calculator className="h-8 w-8 text-text-secondary mx-auto opacity-40" />
            <p className="font-bold text-text-primary">{isAr ? 'لا توجد تسويات مالية محتسبة بعد' : 'No settlements calculated yet'}</p>
            {hasPermission('partners:settlements:calculate') && <Button variant="outline" size="sm" onClick={() => setIsCalculateModalOpen(true)}>
              {isAr ? 'احتساب أول تسوية' : 'Calculate First Settlement'}
            </Button>}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-surface-tertiary border-b border-border-light text-text-secondary font-semibold">
                <tr>
                  <th className="px-4 py-3 text-start">{isAr ? 'رقم التسوية (ID)' : 'Settlement ID'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'اسم الشريك' : 'Partner Name'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'الاتجاه المالي' : 'Direction'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'فترة التسوية' : 'Period'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'إجمالي المبلغ' : 'Total Amount'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'التفاصيل' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-light text-text-primary">
                {settlements.map((settle) => (
                  <tr key={settle.id} className="hover:bg-surface-tertiary/50 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold text-primary">
                      #{settle.id.slice(0, 8)}
                    </td>
                    <td className="px-4 py-3 font-bold">
                      {settle.partner?.displayName || settle.partner?.businessName || 'Partner'}
                    </td>
                    <td className="px-4 py-3">
                      <FinancialDirectionBadge direction={settle.direction} />
                    </td>
                    <td className="px-4 py-3 text-text-secondary">
                      <div className="flex items-center gap-1 text-[11px]">
                        <Calendar className="h-3 w-3" />
                        <span>
                          {new Date(settle.periodStart).toLocaleDateString(isAr ? 'ar-EG' : 'en-US')} -{' '}
                          {new Date(settle.periodEnd).toLocaleDateString(isAr ? 'ar-EG' : 'en-US')}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-extrabold text-primary text-sm">
                      {settle.totalAmount} {settle.currency}
                    </td>
                    <td className="px-4 py-3">
                      <SettlementStatusBadge status={settle.status} />
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setSelectedSettlementId(settle.id)}
                        className="inline-flex items-center gap-1 text-primary hover:underline font-semibold"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>{isAr ? 'عرض وتفاصيل' : 'Details'}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Calculate Modal */}
      {hasPermission('partners:settlements:calculate') && <CalculateSettlementModal
        isOpen={isCalculateModalOpen}
        onClose={() => setIsCalculateModalOpen(false)}
      />}
    </div>
  );
}

export default SettlementsList;
