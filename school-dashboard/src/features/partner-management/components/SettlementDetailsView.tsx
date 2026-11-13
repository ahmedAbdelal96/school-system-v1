'use client';

import React, { useState } from 'react';
import { useLocale } from 'next-intl';
import { toast } from 'sonner';
import {
  ArrowRight,
  ArrowLeft,
  Calendar,
  AlertCircle,
  CreditCard,
  RotateCcw,
  ShieldCheck,
  Building2,
} from 'lucide-react';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Modal } from '@/components/ui/modal';
import { SettlementStatusBadge } from './SettlementStatusBadge';
import { FinancialDirectionBadge } from './FinancialDirectionBadge';
import {
  useSettlement,
  useApproveSettlement,
  usePaySettlement,
  useReverseSettlement,
} from '../hooks/use-partner-management';
import { usePartnerPermissions } from '../hooks/use-partner-permissions';

interface SettlementDetailsViewProps {
  id: string;
  onBack?: () => void;
}

export function SettlementDetailsView({ id, onBack }: SettlementDetailsViewProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const { data: settlement, isLoading, isError, error } = useSettlement(id);

  const approveMutation = useApproveSettlement();
  const payMutation = usePaySettlement();
  const reverseMutation = useReverseSettlement();
  const { hasPermission } = usePartnerPermissions();

  // Payment modal state
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentBlockedError, setPaymentBlockedError] = useState<string | null>(null);
  const [ledgerJournalId, setLedgerJournalId] = useState<string | null>(null);
  const [isReversalModalOpen, setIsReversalModalOpen] = useState(false);
  const [reversalReason, setReversalReason] = useState('');
  const [reversalValidationError, setReversalValidationError] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="p-12 text-center text-xs text-text-secondary space-y-3">
        <div className="h-6 w-48 bg-surface-tertiary rounded animate-pulse mx-auto" />
        <p>{isAr ? 'جاري تحميل تفاصيل التسوية المالية…' : 'Loading settlement details…'}</p>
      </div>
    );
  }

  if (isError || !settlement) {
    return (
      <div className="p-12 text-center text-xs text-red-600 space-y-3 bg-surface-primary border border-border-strong rounded-2xl">
        <p className="font-semibold">
          {(error as any)?.response?.data?.message || (isAr ? 'لم يتم العثور على التسوية' : 'Settlement not found')}
        </p>
      </div>
    );
  }

  const BackIcon = isAr ? ArrowRight : ArrowLeft;

  const handleApprove = async () => {
    try {
      await approveMutation.mutateAsync(id);
      toast.success(isAr ? 'تم اعتماد التسوية المالية بنجاح' : 'Settlement approved successfully');
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      const errorStr = Array.isArray(msg) ? msg.join(', ') : msg;
      toast.error(errorStr || (isAr ? 'فشل اعتماد التسوية' : 'Failed to approve settlement'));
    }
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPaymentBlockedError(null);

    try {
      const result = await payMutation.mutateAsync({
        id,
        payload: { paymentReference: paymentReference.trim() || 'REF-SETTLE' },
      });
      setLedgerJournalId(result.ledgerJournalId ?? null);
      toast.success(isAr ? 'تم تسجيل سداد التسوية' : 'Settlement payment recorded');
      setIsPaymentModalOpen(false);
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      const errorStr = Array.isArray(msg) ? msg.join(', ') : msg;
      const errorCode = err?.response?.data?.code;

      if (errorCode === 'PARTNER_SETTLEMENT_LEDGER_NOT_CONFIGURED') {
        setPaymentBlockedError(
          isAr
            ? 'الدفع غير متاح حاليًا حتى يتم استكمال إعداد الحسابات المالية المعتمدة.'
            : 'Payment is currently unavailable until the approved finance account mapping is configured.',
        );
      } else {
        toast.error(errorStr || (isAr ? 'فشل سداد التسوية' : 'Payment failed'));
      }
    }
  };

  const handleReverseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const reason = reversalReason.trim();
    if (reason.length < 3 || reason.length > 1000) {
      setReversalValidationError(
        isAr ? 'سبب العكس يجب أن يكون بين 3 و1000 حرف.' : 'The reason must be between 3 and 1000 characters.',
      );
      return;
    }

    try {
      await reverseMutation.mutateAsync({ id, payload: { reason } });
      toast.success(isAr ? 'تم إلغاء وعكس التسوية بنجاح' : 'Settlement reversed successfully');
      setIsReversalModalOpen(false);
      setReversalReason('');
      setReversalValidationError(null);
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      const errorStr = Array.isArray(msg) ? msg.join(', ') : msg;
      toast.error(errorStr || (isAr ? 'فشل عكس التسوية' : 'Failed to reverse settlement'));
    }
  };

  const displayedLedgerJournalId = ledgerJournalId || settlement.ledgerJournalId;
  const reversalReasonLength = reversalReason.trim().length;
  const reversalReasonValid = reversalReasonLength >= 3 && reversalReasonLength <= 1000;

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-semibold text-text-secondary hover:text-text-primary transition-colors"
        >
          <BackIcon className="h-4 w-4" />
          <span>{isAr ? 'العودة إلى جدول التسويات' : 'Back to Settlements List'}</span>
        </button>
      )}

      {/* Main Card */}
      <div className="rounded-2xl border border-border-strong bg-surface-primary p-6 shadow-theme-xs space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-border-light pb-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <SettlementStatusBadge status={settlement.status} />
              <FinancialDirectionBadge direction={settlement.direction} />
              <span className="font-mono text-xs font-bold text-text-secondary">
                #{settlement.id.slice(0, 8)}
              </span>
            </div>

            <h1 className="text-xl font-bold text-text-primary tracking-tight flex items-center gap-2">
              <Building2 className="h-5 w-5 text-primary" />
              <span>{settlement.partner?.displayName || settlement.partner?.businessName || 'Partner Settlement'}</span>
            </h1>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            {(settlement.status === 'CALCULATED' || settlement.status === 'PENDING_APPROVAL') &&
              hasPermission('partners:settlements:approve') && (
              <Button
                variant="primary"
                size="sm"
                onClick={handleApprove}
                disabled={approveMutation.isPending}
                startIcon={<ShieldCheck className="h-4 w-4" />}
              >
                {approveMutation.isPending
                  ? isAr
                    ? 'جاري الاعتماد…'
                    : 'Approving…'
                  : isAr
                  ? 'اعتماد التسوية المالية'
                  : 'Approve Settlement'}
              </Button>
            )}

            {settlement.status === 'APPROVED' && hasPermission('partners:settlements:pay') && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setPaymentBlockedError(null);
                  setIsPaymentModalOpen(true);
                }}
                startIcon={<CreditCard className="h-4 w-4" />}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {isAr ? 'تسجيل سداد التسوية' : 'Record Payment'}
              </Button>
            )}

            {settlement.status === 'PAID' &&
              hasPermission('partners:settlements:reverse') && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setReversalReason('');
                  setReversalValidationError(null);
                  setIsReversalModalOpen(true);
                }}
                disabled={reverseMutation.isPending}
                startIcon={<RotateCcw className="h-4 w-4" />}
                className="text-rose-600 border-rose-200 hover:bg-rose-50"
              >
                {isAr ? 'إلغاء / عكس التسوية' : 'Reverse Settlement'}
              </Button>
            )}
          </div>
        </div>

        {/* Summary Metric Cards */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="p-4 rounded-xl bg-surface-tertiary border border-border-light space-y-1">
            <span className="text-[11px] font-semibold text-text-secondary block">
              {isAr ? 'إجمالي قيمة التسوية' : 'Total Settlement Amount'}
            </span>
            <p className="text-xl font-extrabold text-primary">
              {settlement.totalAmount} {settlement.currency}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-surface-tertiary border border-border-light space-y-1">
            <span className="text-[11px] font-semibold text-text-secondary block">
              {isAr ? 'الفترة الزمنية المحسوبة' : 'Calculated Period'}
            </span>
            <p className="text-xs font-bold text-text-primary flex items-center gap-1.5 pt-1">
              <Calendar className="h-3.5 w-3.5 text-text-secondary" />
              <span>
                {new Date(settlement.periodStart).toLocaleDateString(isAr ? 'ar-EG' : 'en-US')} -{' '}
                {new Date(settlement.periodEnd).toLocaleDateString(isAr ? 'ar-EG' : 'en-US')}
              </span>
            </p>
          </div>

          <div className="p-4 rounded-xl bg-surface-tertiary border border-border-light space-y-1">
            <span className="text-[11px] font-semibold text-text-secondary block">
              {isAr ? 'عدد البنود المشمولة' : 'Included Obligation Lines'}
            </span>
            <p className="text-xl font-extrabold text-text-primary">
              {settlement.lines?.length || 0} {isAr ? 'بند' : 'lines'}
            </p>
          </div>
        </div>

        {/* Lines Table */}
        <div className="space-y-3 pt-2">
          <h3 className="text-sm font-bold text-text-primary">
            {isAr ? 'بنود الالتزامات المالية المشمولة في هذه التسوية' : 'Included Settlement Lines'}
          </h3>

          {!settlement.lines || settlement.lines.length === 0 ? (
            <p className="text-xs text-text-secondary italic">
              {isAr ? 'لا توجد بنود تفصيلية في هذه التسوية.' : 'No detailed lines found.'}
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border-light">
              <table className="w-full text-xs text-start">
                <thead className="bg-surface-tertiary text-text-secondary font-semibold border-b border-border-light">
                  <tr>
                    <th className="px-4 py-2.5 text-start">{isAr ? 'معرف البند' : 'Line ID'}</th>
                    <th className="px-4 py-2.5 text-start">{isAr ? 'الاتجاه المالي' : 'Direction'}</th>
                    <th className="px-4 py-2.5 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                    <th className="px-4 py-2.5 text-start">{isAr ? 'المبلغ' : 'Amount'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-light text-text-primary">
                  {settlement.lines.map((line) => (
                    <tr key={line.id}>
                      <td className="px-4 py-2.5 font-mono text-text-secondary">
                        #{line.id.slice(0, 8)}
                      </td>
                      <td className="px-4 py-2.5">
                        {line.obligation?.direction || settlement.direction}
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-emerald-700">
                        {line.obligation?.status || 'OPEN'}
                      </td>
                      <td className="px-4 py-2.5 font-extrabold text-primary">
                        {line.amount} {settlement.currency}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {displayedLedgerJournalId && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
            <span className="font-semibold">
              {isAr ? 'مرجع قيد دفتر الأستاذ' : 'Ledger journal reference'}
            </span>
            <code className="max-w-full break-all font-mono text-[11px]">{displayedLedgerJournalId}</code>
          </div>
        )}
      </div>

      {/* Payment Modal (Handling Fail-Closed Boundary) */}
      <Modal isOpen={isPaymentModalOpen} onClose={() => setIsPaymentModalOpen(false)} className="max-w-md p-6">
        <form onSubmit={handlePaySubmit} className="space-y-4 text-xs">
          <div className="flex items-center gap-2 border-b border-border-light pb-3">
            <CreditCard className="h-5 w-5 text-emerald-600" />
            <h3 className="text-base font-bold text-text-primary">
              {isAr ? 'تسجيل تنفيذ سداد التسوية' : 'Execute Settlement Payment'}
            </h3>
          </div>

          {paymentBlockedError ? (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 dark:bg-amber-950/40 dark:text-amber-300 space-y-2">
              <div className="flex items-center gap-2 font-bold text-sm text-amber-800 dark:text-amber-400">
                <AlertCircle className="h-5 w-5 shrink-0" />
                <span>{isAr ? 'إجراء السداد غير متاح حالياً' : 'Payment Currently Blocked'}</span>
              </div>
              <p className="leading-relaxed">{paymentBlockedError}</p>
            </div>
          ) : (
            <>
              <p className="text-text-secondary">
                {isAr
                  ? 'سيتم تسجيل السداد وإرسال العملية لقيود دفتر الحسابات المالية.'
                  : 'Enter transaction payment reference code to execute payment.'}
              </p>

              <div>
                <label className="font-semibold block mb-1">
                  {isAr ? 'مرجع السداد / رقم الشيك أو التحويل *' : 'Payment Reference Number *'}
                </label>
                <Input
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  placeholder="REF-BANK-123456"
                  required
                />
              </div>
            </>
          )}

          <div className="flex justify-end gap-3 pt-3 border-t border-border-light">
            <Button variant="ghost" type="button" onClick={() => setIsPaymentModalOpen(false)}>
              {isAr ? 'إغلاق' : 'Close'}
            </Button>
            {!paymentBlockedError && (
              <Button
                variant="primary"
                type="submit"
                disabled={payMutation.isPending}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {payMutation.isPending
                  ? isAr
                    ? 'جاري التنفيذ…'
                    : 'Processing…'
                  : isAr
                  ? 'تأكيد السداد'
                  : 'Confirm Payment'}
              </Button>
            )}
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={isReversalModalOpen}
        onClose={() => setIsReversalModalOpen(false)}
        className="max-w-md p-6"
      >
        <form onSubmit={handleReverseSubmit} className="space-y-4 text-xs">
          <div className="flex items-center gap-2 border-b border-border-light pb-3">
            <RotateCcw className="h-5 w-5 text-rose-600" />
            <h3 className="text-base font-bold text-text-primary">
              {isAr ? 'عكس سداد التسوية' : 'Reverse Settlement Payment'}
            </h3>
          </div>

          <p className="leading-relaxed text-text-secondary">
            {isAr
              ? 'سيتم إنشاء قيد عكسي مع الاحتفاظ بالقيد الأصلي وإعادة فتح الالتزامات المرتبطة.'
              : 'The original journal will remain intact while an inverse journal is created and linked obligations are reopened.'}
          </p>

          <div>
            <label htmlFor="settlement-reversal-reason" className="mb-1 block font-semibold text-rose-700">
              {isAr ? 'سبب العكس (مطلوب) *' : 'Reversal reason (required) *'}
            </label>
            <Textarea
              id="settlement-reversal-reason"
              value={reversalReason}
              onChange={(e) => {
                setReversalReason(e.target.value);
                if (reversalValidationError) setReversalValidationError(null);
              }}
              placeholder={isAr ? 'اكتب سببًا واضحًا للعكس…' : 'Explain why this paid settlement is being reversed…'}
              minLength={3}
              maxLength={1000}
              required
              rows={4}
              error={Boolean(reversalValidationError)}
              aria-describedby={reversalValidationError ? 'settlement-reversal-error' : undefined}
              className="min-h-[120px] text-xs"
            />
            <div className="mt-1 flex items-start justify-between gap-3">
              <p id="settlement-reversal-error" className="text-[11px] text-error-600" role="alert">
                {reversalValidationError}
              </p>
              <span className="shrink-0 text-[11px] text-text-secondary">{reversalReasonLength}/1000</span>
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-border-light pt-3">
            <Button variant="ghost" type="button" onClick={() => setIsReversalModalOpen(false)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button
              variant="destructive"
              type="submit"
              disabled={reverseMutation.isPending || !reversalReasonValid}
              isLoading={reverseMutation.isPending}
            >
              {isAr ? 'تأكيد العكس' : 'Confirm reversal'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default SettlementDetailsView;
