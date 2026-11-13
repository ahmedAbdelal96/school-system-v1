'use client';

import React, { useState } from 'react';
import { useLocale } from 'next-intl';
import { toast } from 'sonner';
import { Award, Calendar, RefreshCw, RotateCcw, AlertTriangle } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useRedemptions, useReverseRedemption } from '../hooks/use-partner-management';
import { PartnerRedemption } from '../types/partner-management';
import { usePartnerPermissions } from '../hooks/use-partner-permissions';

export function RedemptionsList() {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const { data: redemptions = [], isLoading, isError, error, refetch } = useRedemptions();
  const reverseMutation = useReverseRedemption();
  const { hasPermission } = usePartnerPermissions();

  // Reversal Modal State
  const [reversalTarget, setReversalTarget] = useState<PartnerRedemption | null>(null);
  const [reversalReason, setReversalReason] = useState('');

  const handleReverseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reversalTarget) return;
    if (reversalReason.trim().length < 3) {
      toast.error(isAr ? 'سبب إلغاء/عكس الاستفادة مطلوب' : 'Reversal reason is required');
      return;
    }

    try {
      await reverseMutation.mutateAsync({
        id: reversalTarget.id,
        payload: { reason: reversalReason.trim() },
      });

      toast.success(isAr ? 'تم إلغاء وعكس العملية بنجاح' : 'Redemption reversed successfully');
      setReversalTarget(null);
      setReversalReason('');
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      const errorStr = Array.isArray(msg) ? msg.join(', ') : msg;
      toast.error(errorStr || (isAr ? 'فشل عكس الاستفادة' : 'Failed to reverse redemption'));
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-text-primary">
            {isAr ? 'سجل العمليات والاستفادات (Redemptions Log)' : 'Redemptions History Log'}
          </h3>
          <p className="text-xs text-text-secondary">
            {isAr
              ? 'تتبع واستعراض كافة العمليات المسجلة للاستفادة من عروض الشركاء وإلغاء المعاملات'
              : 'Track redemptions executed by students, parents, and staff with full correction reversal audit'}
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          startIcon={<RefreshCw className="h-4 w-4" />}
        >
          {isAr ? 'تحديث' : 'Refresh'}
        </Button>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-border-strong bg-surface-primary shadow-theme-xs overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-xs text-text-secondary space-y-2">
            <div className="h-5 w-32 bg-surface-tertiary rounded animate-pulse mx-auto" />
            <p>{isAr ? 'جاري تحميل سجل الاستفادات…' : 'Loading redemptions…'}</p>
          </div>
        ) : isError ? (
          <div className="p-8 text-center text-xs text-red-600">
            <p>{(error as any)?.response?.data?.message || (isAr ? 'حدث خطأ أثناء تحميل سجل الاستفادات' : 'Error loading redemptions')}</p>
          </div>
        ) : redemptions.length === 0 ? (
          <div className="p-8 text-center text-xs text-text-secondary space-y-3">
            <Award className="h-8 w-8 text-text-secondary mx-auto opacity-40" />
            <p className="font-bold text-text-primary">{isAr ? 'لا توجد عمليات مسبقة' : 'No redemptions logged yet'}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-surface-tertiary border-b border-border-light text-text-secondary font-semibold">
                <tr>
                  <th className="px-4 py-3 text-start">{isAr ? 'رقم العملية (ID)' : 'Transaction ID'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'الشريك والعرض' : 'Partner & Offer'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'الفئة والمستفيد' : 'Subject & Audience'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'تاريخ العملية' : 'Redeemed At'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'مقدار الخصم/المنفعة' : 'Benefit / Discount'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'التصحيح' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-light text-text-primary">
                {redemptions.map((red) => (
                  <tr key={red.id} className="hover:bg-surface-tertiary/50 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold text-primary">
                      #{red.id.slice(0, 8)}
                    </td>
                    <td className="px-4 py-3 font-medium">
                      <div className="space-y-0.5">
                        <p className="font-bold">{red.partner?.displayName || red.partner?.businessName || 'Partner'}</p>
                        <p className="text-[11px] text-text-secondary">{red.offer?.title || 'Offer'}</p>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="space-y-0.5">
                        <p className="font-semibold">{red.subjectDisplayName || red.subjectId.slice(0, 8)}</p>
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-surface-tertiary text-[10px] font-bold text-text-secondary">
                          {red.audience}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-text-secondary">
                      <div className="flex items-center gap-1 text-[11px]">
                        <Calendar className="h-3 w-3" />
                        <span>{new Date(red.redeemedAt).toLocaleString(isAr ? 'ar-EG' : 'en-US')}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-extrabold text-emerald-700 dark:text-emerald-400">
                      {red.benefitAmount !== undefined && red.benefitAmount !== null
                        ? `${red.benefitAmount} ${red.currency || ''}`
                        : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold ${
                          red.status === 'CONFIRMED'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {red.status === 'CONFIRMED'
                          ? isAr
                            ? 'مؤكدة'
                            : 'Confirmed'
                          : isAr
                          ? 'ملغاة / معكوسة'
                          : 'Reversed'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {red.status === 'CONFIRMED' && hasPermission('partners:redemptions:reverse') && (
                        <button
                          type="button"
                          onClick={() => {
                            setReversalTarget(red);
                            setReversalReason('');
                          }}
                          className="px-2 py-1 rounded bg-rose-50 text-rose-700 hover:bg-rose-100 text-[11px] font-bold transition-colors flex items-center gap-1"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>{isAr ? 'إلغاء المعاملة' : 'Reverse'}</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Reversal Modal */}
      {reversalTarget && (
        <Modal isOpen={Boolean(reversalTarget)} onClose={() => setReversalTarget(null)} className="max-w-md p-6">
          <form onSubmit={handleReverseSubmit} className="space-y-4 text-xs">
            <div className="flex items-center gap-2 border-b border-border-light pb-3">
              <AlertTriangle className="h-5 w-5 text-rose-600" />
              <h3 className="text-base font-bold text-text-primary">
                {isAr ? 'إلغاء وعكس العملية (Reversal)' : 'Reverse Redemption Operation'}
              </h3>
            </div>

            <p className="text-text-secondary leading-relaxed">
              {isAr
                ? 'إلغاء العملية يعد تصحيحاً تجارياً ولن يقوم بحذف العملية الأصلية، بل سيقوم بإضافة سجل إلغاء موثق بالسجل.'
                : 'Reversing a redemption logs a business correction entry. The original record is retained.'}
            </p>

            <div>
              <label className="font-semibold block mb-1 text-rose-700">
                {isAr ? 'سبب التراجع/الإلغاء (مطلوب) *' : 'Reversal Reason (Required) *'}
              </label>
              <Input
                value={reversalReason}
                onChange={(e) => setReversalReason(e.target.value)}
                placeholder={isAr ? 'مثال: خطأ في إدخال بيانات المستفيد' : 'e.g., Data entry error'}
                required
                minLength={3}
              />
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-border-light">
              <Button variant="ghost" type="button" onClick={() => setReversalTarget(null)}>
                {isAr ? 'إلغاء' : 'Cancel'}
              </Button>
              <Button
                variant="primary"
                type="submit"
                disabled={reverseMutation.isPending}
                className="bg-rose-600 hover:bg-rose-700 text-white"
              >
                {reverseMutation.isPending
                  ? isAr
                    ? 'جاري العكس…'
                    : 'Reversing…'
                  : isAr
                  ? 'تأكيد إيقاف وعكس المعاملة'
                  : 'Confirm Reversal'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default RedemptionsList;
