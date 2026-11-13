'use client';

import React, { useState } from 'react';
import { useLocale } from 'next-intl';
import { toast } from 'sonner';
import { Calculator } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import NativeSelect from '@/components/ui/native-select';
import DatePicker from '@/components/ui/date-picker';
import { Modal } from '@/components/ui/modal';
import { useCalculateSettlement, usePartners } from '../hooks/use-partner-management';
import { PartnerFinancialDirection } from '../types/partner-management';

const DEFAULT_PERIOD_END = new Date().toISOString().split('T')[0];
const DEFAULT_PERIOD_START = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
  .toISOString()
  .split('T')[0];

interface CalculateSettlementModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CalculateSettlementModal({ isOpen, onClose }: CalculateSettlementModalProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const { data: partners = [], isLoading: isPartnersLoading } = usePartners();
  const calculateMutation = useCalculateSettlement();

  const [partnerId, setPartnerId] = useState('');
  const [direction, setDirection] = useState<PartnerFinancialDirection>('PARTNER_TO_SCHOOL');
  const [periodStart, setPeriodStart] = useState(
    DEFAULT_PERIOD_START,
  );
  const [periodEnd, setPeriodEnd] = useState(DEFAULT_PERIOD_END);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerId) {
      toast.error(isAr ? 'يرجى اختيار الشريك' : 'Please select partner');
      return;
    }
    if (!periodStart || !periodEnd) {
      toast.error(isAr ? 'يرجى اختيار الفترة الزمنية' : 'Period dates are required');
      return;
    }

    try {
      await calculateMutation.mutateAsync({
        partnerId,
        direction,
        periodStart,
        periodEnd,
      });

      toast.success(isAr ? 'تم احتساب مسودة التسوية المالية بنجاح' : 'Settlement calculated successfully');
      onClose();
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      const errorStr = Array.isArray(msg) ? msg.join(', ') : msg;
      toast.error(errorStr || (isAr ? 'فشل احتساب التسوية' : 'Failed to calculate settlement'));
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-md p-6">
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div className="flex items-center gap-2 border-b border-border-light pb-3">
          <Calculator className="h-5 w-5 text-primary" />
          <h3 className="text-lg font-bold text-text-primary">
            {isAr ? 'احتساب تسوية مالية جديدة (Calculate Settlement)' : 'Calculate New Partner Settlement'}
          </h3>
        </div>

        {/* Partner Select */}
        <div>
          <label className="font-semibold block mb-1">
            {isAr ? 'اختر الشريك التجاري *' : 'Select Partner *'}
          </label>
          {isPartnersLoading ? (
            <div className="h-10 w-full bg-surface-tertiary rounded-xl animate-pulse" />
          ) : (
            <NativeSelect
              value={partnerId}
              onChange={(e) => setPartnerId(e.target.value)}
              required
            >
              <option value="">{isAr ? 'اختر شريك…' : 'Select a partner…'}</option>
              {partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.displayName || p.businessName}
                </option>
              ))}
            </NativeSelect>
          )}
        </div>

        {/* Financial Direction */}
        <div>
          <label className="font-semibold block mb-1">
            {isAr ? 'الاتجاه المالي للتسوية *' : 'Financial Settlement Direction *'}
          </label>
          <NativeSelect
            value={direction}
            onChange={(e) => setDirection(e.target.value as PartnerFinancialDirection)}
            required
          >
            <option value="PARTNER_TO_SCHOOL">
              {isAr ? 'الشريك يدفع للمدرسة (Partner → School)' : 'Partner pays School (Partner → School)'}
            </option>
            <option value="SCHOOL_TO_PARTNER">
              {isAr ? 'المدرسة تدفع للشريك (School → Partner)' : 'School pays Partner (School → Partner)'}
            </option>
            <option value="NONE">{isAr ? 'بدون التزام مالي مباشر (None)' : 'Non-financial (None)'}</option>
          </NativeSelect>
        </div>

        {/* Period Start */}
        <div>
          <label className="font-semibold block mb-1">
            {isAr ? 'بداية الفترة المالية (Period Start) *' : 'Period Start Date *'}
          </label>
          <DatePicker value={periodStart} onChange={(val) => setPeriodStart(val)} />
        </div>

        {/* Period End */}
        <div>
          <label className="font-semibold block mb-1">
            {isAr ? 'نهاية الفترة المالية (Period End) *' : 'Period End Date *'}
          </label>
          <DatePicker value={periodEnd} onChange={(val) => setPeriodEnd(val)} />
        </div>

        {/* Modal Footer */}
        <div className="flex justify-end gap-3 pt-4 border-t border-border-light">
          <Button variant="ghost" type="button" onClick={onClose}>
            {isAr ? 'إلغاء' : 'Cancel'}
          </Button>
          <Button variant="primary" type="submit" disabled={calculateMutation.isPending}>
            {calculateMutation.isPending
              ? isAr
                ? 'جاري الاحتساب…'
                : 'Calculating…'
              : isAr
              ? 'احتساب التسوية'
              : 'Calculate Settlement'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default CalculateSettlementModal;
