'use client';

import React, { useRef, useState } from 'react';
import { useLocale } from 'next-intl';
import { toast } from 'sonner';
import {
  CreditCard,
  Plus,
  DollarSign,
  FileText,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Calendar,
  ExternalLink,
  Ban,
  Tag,
  Receipt,
} from 'lucide-react';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import NativeSelect from '@/components/ui/native-select';
import DatePicker from '@/components/ui/date-picker';
import { Modal } from '@/components/ui/modal';
import {
  useFeeInvoices,
  useStudentLedger,
  useFeeStructures,
  useGenerateInvoices,
  usePostPayment,
  useCreateAdjustment,
  useWaiveInvoiceBalance,
  useCancelInvoice,
} from '@/lib/api/hooks/use-fees-finance';
import type { FeeInvoice, StudentLedgerEntry } from '@/types/fees-finance';
import { formatCurrencyAmount } from '@/lib/utils/currency';

interface FeesAccountTabProps {
  studentId: string;
  selectedYearId: string;
  canViewFees?: boolean;
}

export function FeesAccountTab({
  studentId,
  selectedYearId,
  canViewFees = true,
}: FeesAccountTabProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  // 1. Data Queries
  const invoicesQuery = useFeeInvoices({ studentId, academicYearId: selectedYearId });
  const ledgerQuery = useStudentLedger(studentId, { academicYearId: selectedYearId });
  const structuresQuery = useFeeStructures({ academicYearId: selectedYearId });

  // Mutations
  const generateInvoiceMutation = useGenerateInvoices();
  const postPaymentMutation = usePostPayment();
  const createAdjustmentMutation = useCreateAdjustment();
  const waiveBalanceMutation = useWaiveInvoiceBalance();
  const cancelInvoiceMutation = useCancelInvoice();

  // Modals state
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [isAdjustmentModalOpen, setIsAdjustmentModalOpen] = useState(false);
  const [isWaiveModalOpen, setIsWaiveModalOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<FeeInvoice | null>(null);
  const paymentSequence = useRef(0);

  // Form states
  const [paymentForm, setPaymentForm] = useState({
    invoiceId: '',
    amount: '',
    paymentMethod: 'Cash',
    receiptNumber: '',
    notes: '',
  });

  const [invoiceForm, setInvoiceForm] = useState({
    structureId: '',
    dueDate: '',
  });

  const [adjustmentForm, setAdjustmentForm] = useState({
    type: 'Credit',
    amount: '',
    reason: '',
    effectiveDate: '',
  });

  const [waiveForm, setWaiveForm] = useState({
    waiveAmount: '',
    reason: '',
  });

  // Handle 403 Permission Guard
  const isForbidden =
    !canViewFees ||
    (invoicesQuery.isError && (invoicesQuery.error as any)?.response?.status === 403);

  if (isForbidden) {
    return (
      <div className="rounded-2xl border border-border-strong bg-surface-primary p-12 text-center text-text-secondary flex flex-col items-center justify-center gap-3">
        <ShieldAlert className="h-10 w-10 text-amber-600" />
        <h3 className="text-base font-bold text-text-primary">
          {isAr ? 'غير مصرح باستعراض الحسابات والرسوم' : 'Financial Ledger Permission Restricted'}
        </h3>
        <p className="text-xs max-w-md">
          {isAr
            ? 'تتطلب صلاحيات الوصول إلى الحسابات والرسوم المالية دور المحاسب أو مدير النظام.'
            : 'Access to financial ledgers and invoices requires Accountant or Administrator roles.'}
        </p>
      </div>
    );
  }

  const invoices = invoicesQuery.data?.data || [];
  const ledgerData = ledgerQuery.data;
  const ledgerEntries = ledgerData?.data || [];
  const summary = {
    outstandingBalance: ledgerData?.balance,
    totalInvoiced: ledgerData?.totalInvoiced,
    totalPaid: ledgerData?.totalPaid,
  };
  const structures = structuresQuery.data?.data || [];
  const currency = ledgerData?.currency || invoices.find((invoice) => invoice.currency)?.currency || '—';

  const formatAmount = (value: number | string | null | undefined) => {
    if (value === null || value === undefined) return '—';
    return formatCurrencyAmount(value, currency, locale);
  };
  const movementLabel = (type: StudentLedgerEntry['entryType']) => {
    const labels = {
      INVOICE: isAr ? 'فاتورة' : 'Invoice',
      INSTALLMENT: isAr ? 'قسط' : 'Installment',
      PAYMENT: isAr ? 'دفعة' : 'Payment',
      ADJUSTMENT: isAr ? 'تعديل' : 'Adjustment',
      REVERSAL: isAr ? 'استرداد دفعة' : 'Payment refund',
    };
    return labels[type];
  };

  const formatInvoiceStatus = (status: string | undefined) => {
    const normalizedStatus = String(status || 'OPEN').toUpperCase();
    if (!isAr) return status || 'Open';
    return (
      {
        OPEN: 'مفتوحة',
        PARTIAL: 'جزئية',
        PAID: 'مدفوعة',
        OVERDUE: 'متأخرة',
        CLOSED: 'مغلقة',
        CANCELLED: 'ملغاة',
        VOIDED: 'ملغاة',
      } as Record<string, string>
    )[normalizedStatus] || status || 'مفتوحة';
  };

  const isInvoiceWritable = (invoice: FeeInvoice) => {
    const status = String(invoice.status || '').toUpperCase();
    const balance = Number(invoice.balanceAmount ?? invoice.totalAmount ?? 0);
    return (
      balance > 0 &&
      !invoice.lifecycle?.isLocked &&
      !invoice.lifecycle?.isVoided &&
      !['PAID', 'CLOSED', 'CANCELLED', 'VOIDED'].includes(status)
    );
  };

  // Open Payment Modal pre-selecting invoice if available
  const handleOpenPayment = (inv?: FeeInvoice) => {
    if (inv && !isInvoiceWritable(inv)) {
      toast.error(isAr ? 'لا يمكن تسجيل دفع على فاتورة مغلقة أو مدفوعة' : 'Payments are not allowed for a closed or paid invoice');
      return;
    }
    setSelectedInvoice(inv || null);
    paymentSequence.current += 1;
    setPaymentForm({
      invoiceId: inv?.id || '',
      amount: inv ? String(inv.balanceAmount ?? inv.totalAmount ?? '') : '',
      paymentMethod: 'Cash',
      receiptNumber: '',
      notes: '',
    });
    setIsPaymentModalOpen(true);
  };

  const handleOpenWaive = (inv: FeeInvoice) => {
    if (!isInvoiceWritable(inv)) {
      toast.error(isAr ? 'لا يمكن إجراء تسوية على فاتورة مغلقة أو مدفوعة' : 'Adjustments are not allowed for a closed or paid invoice');
      return;
    }
    setSelectedInvoice(inv);
    setWaiveForm({
      waiveAmount: String(inv.balanceAmount || 0),
      reason: '',
    });
    setIsWaiveModalOpen(true);
  };

  // Submit Handlers
  const handlePostPaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentForm.amount || Number(paymentForm.amount) <= 0) return;

    const targetInvoice = invoices.find((invoice) => invoice.id === paymentForm.invoiceId) || invoices.find(isInvoiceWritable);
    const targetInvoiceId = targetInvoice?.id;
    if (!targetInvoiceId) {
      toast.error(
        isAr
          ? 'يجب إصدار فاتورة للطالب أولاً قبل تسجيل الدفعة'
          : 'Please generate an invoice for the student before posting payment',
      );
      return;
    }
    if (!isInvoiceWritable(targetInvoice)) {
      toast.error(isAr ? 'لا يمكن تسجيل دفع على فاتورة مغلقة أو مدفوعة' : 'Payments are not allowed for a closed or paid invoice');
      return;
    }

    try {
      await postPaymentMutation.mutateAsync({
        studentId,
        invoiceId: targetInvoiceId,
        amount: Number(paymentForm.amount),
        method: paymentForm.paymentMethod as any, // 'Cash' | 'Card' | 'Online' | 'BankTransfer'
        idempotencyKey: `student-${studentId}-payment-${paymentSequence.current}`,
        referenceNo: paymentForm.receiptNumber || undefined,
        note: paymentForm.notes || undefined,
      });

      toast.success(isAr ? 'تم تسجيل الدفعة المالية بنجاح' : 'Payment posted successfully');
      setIsPaymentModalOpen(false);
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      const errorStr = Array.isArray(msg) ? msg.join(', ') : msg;
      toast.error(errorStr || (isAr ? 'فشل تسجيل الدفعة' : 'Payment failed'));
    }
  };

  const handleGenerateInvoiceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoiceForm.structureId) return;

    try {
      await generateInvoiceMutation.mutateAsync({
        academicYearId: selectedYearId,
        structureId: invoiceForm.structureId,
        studentIds: [studentId],
        dueDate: invoiceForm.dueDate || undefined,
      });

      toast.success(isAr ? 'تم إصدار الفاتورة بنجاح' : 'Invoice generated successfully');
      setIsInvoiceModalOpen(false);
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      const errorStr = Array.isArray(msg) ? msg.join(', ') : msg;
      toast.error(errorStr || (isAr ? 'فشل إصدار الفاتورة' : 'Invoice generation failed'));
    }
  };

  const handleAdjustmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustmentForm.amount || !adjustmentForm.reason.trim()) return;

    const targetInvoiceId = selectedInvoice?.id || invoices.find(isInvoiceWritable)?.id;
    if (!targetInvoiceId) {
      toast.error(
        isAr ? 'يلزم وجود فاتورة صادرة لإجراء التسوية' : 'An issued invoice is required for adjustments',
      );
      return;
    }

    try {
      await createAdjustmentMutation.mutateAsync({
        studentId,
        invoiceId: targetInvoiceId,
        amount: Number(adjustmentForm.amount),
        type: adjustmentForm.type as any, // 'Credit' | 'Debit'
        reason: adjustmentForm.reason,
        effectiveDate: adjustmentForm.effectiveDate || undefined,
      });

      toast.success(isAr ? 'تم إضافة التسوية المالية بنجاح' : 'Adjustment created successfully');
      setIsAdjustmentModalOpen(false);
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      const errorStr = Array.isArray(msg) ? msg.join(', ') : msg;
      toast.error(errorStr || (isAr ? 'فشل إضافة التسوية' : 'Adjustment failed'));
    }
  };

  const handleWaiveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const waiveAmount = Number(waiveForm.waiveAmount);
    const remaining = Number(selectedInvoice?.balanceAmount ?? 0);
    if (!selectedInvoice || !waiveForm.reason.trim() || !Number.isFinite(waiveAmount) || waiveAmount <= 0 || waiveAmount > remaining) {
      toast.error(isAr ? 'يجب أن يكون مبلغ الإعفاء أكبر من صفر ولا يتجاوز المتبقي' : 'Waived amount must be positive and cannot exceed the remaining balance');
      return;
    }

    try {
      await waiveBalanceMutation.mutateAsync({
        id: selectedInvoice.id,
        payload: {
          reason: waiveForm.reason,
          amount: waiveAmount,
        },
      });

      toast.success(isAr ? 'تم خصم المتبقي وتعديل الفاتورة' : 'Balance waived successfully');
      setIsWaiveModalOpen(false);
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      const errorStr = Array.isArray(msg) ? msg.join(', ') : msg;
      toast.error(errorStr || (isAr ? 'فشل إعفاء المتبقي' : 'Waive balance failed'));
    }
  };

  const handleCancelInvoice = async (inv: any) => {
    if (!confirm(isAr ? 'هل أنت متأكد من إلغاء الفاتورة؟' : 'Are you sure you want to cancel this invoice?')) return;

    try {
      await cancelInvoiceMutation.mutateAsync({
        id: inv.id,
        payload: { reason: 'Cancelled by Administrator via Student 360' },
      });
      toast.success(isAr ? 'تم إلغاء الفاتورة' : 'Invoice cancelled successfully');
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      const errorStr = Array.isArray(msg) ? msg.join(', ') : msg;
      toast.error(errorStr || (isAr ? 'فشل إلغاء الفاتورة' : 'Failed to cancel invoice'));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Primary Action Bar */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-text-primary">
            {isAr ? 'الحسابات المالية والرسوم الدراسية' : 'Financial Accounts & Fee Invoices'}
          </h2>
          <p className="text-xs text-text-secondary mt-0.5">
            {isAr
              ? 'إدارة الفواتير، التحصيل، التسويات، وكشف الحساب المالي للطالب'
              : 'Invoice management, payment collection, fee adjustments, and ledger history'}
          </p>
        </div>

        {/* Primary Operational Action Buttons Bar */}
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="primary"
            size="sm"
            onClick={() => handleOpenPayment()}
            startIcon={<DollarSign className="h-4 w-4" />}
          >
            {isAr ? 'تسجيل دفعة / تحصيل' : 'Record Payment'}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsInvoiceModalOpen(true)}
            startIcon={<Plus className="h-4 w-4" />}
          >
            {isAr ? 'إصدار فاتورة' : 'Generate Invoice'}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsAdjustmentModalOpen(true)}
            disabled={!invoices.some(isInvoiceWritable)}
            startIcon={<Tag className="h-4 w-4" />}
          >
            {isAr ? 'إضافة تسوية' : 'Add Adjustment'}
          </Button>

          <a
            href={`/admin/fees-finance?studentId=${studentId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-border-strong bg-surface-primary hover:bg-surface-tertiary transition-colors text-text-primary"
          >
            <span>{isAr ? 'النظام المالي الكامل' : 'Full Finance Module'}</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* Summary Metrics Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-border-strong bg-surface-primary p-4 shadow-theme-xs flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600 dark:bg-red-950/40">
            <DollarSign className="h-5 w-5" />
          </div>
          <div>
            <span className="text-xs text-text-secondary block">{isAr ? 'الرصيد المستحق:' : 'Outstanding Balance:'}</span>
            <span className="text-lg font-bold text-red-600">
              {formatAmount(summary.outstandingBalance)}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-border-strong bg-surface-primary p-4 shadow-theme-xs flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/40">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <span className="text-xs text-text-secondary block">{isAr ? 'إجمالي الفواتير:' : 'Total Invoiced:'}</span>
            <span className="text-lg font-bold text-text-primary">
              {formatAmount(summary.totalInvoiced)}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-border-strong bg-surface-primary p-4 shadow-theme-xs flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <span className="text-xs text-text-secondary block">{isAr ? 'إجمالي المدفوعات:' : 'Total Paid:'}</span>
            <span className="text-lg font-bold text-emerald-600">
              {formatAmount(summary.totalPaid)}
            </span>
          </div>
        </div>
      </div>

      {/* 1. Invoices List Section */}
      <div className="rounded-2xl border border-border-strong bg-surface-primary p-5 shadow-theme-xs space-y-4">
        <h3 className="text-sm font-bold text-text-primary border-b border-border-light pb-3 flex items-center justify-between">
          <span>{isAr ? 'سجل الفواتير الدراسية' : 'Fee Invoices History'}</span>
          <span className="text-xs text-text-secondary font-normal">
            {isAr ? `عدد الفواتير: ${invoices.length}` : `Count: ${invoices.length}`}
          </span>
        </h3>

        {invoicesQuery.isLoading ? (
          <div className="p-8 text-center text-xs text-text-secondary">
            {isAr ? 'جاري تحميل الفواتير…' : 'Loading fee invoices…'}
          </div>
        ) : invoices.length === 0 ? (
          <div className="p-8 text-center text-xs text-text-secondary space-y-2 border border-dashed border-border-strong rounded-xl">
            <FileText className="h-8 w-8 text-text-secondary mx-auto opacity-40" />
            <p className="font-semibold">{isAr ? 'لا توجد فواتير صادرة لهذا الطالب في العام المختار' : 'No fee invoices generated for this student in the selected year'}</p>
            <Button variant="outline" size="sm" onClick={() => setIsInvoiceModalOpen(true)}>
              {isAr ? 'إصدار أول فاتورة' : 'Generate First Invoice'}
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-surface-tertiary border-b border-border-light text-text-secondary font-semibold">
                <tr>
                  <th className="px-4 py-3 text-start">{isAr ? 'رقم الفاتورة' : 'Invoice #'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'تاريخ الاستحقاق' : 'Due Date'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'الإجمالي' : 'Total'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'المدفوع' : 'Paid'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'المتبقي' : 'Remaining'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'الإجراءات' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-light text-text-primary">
                {invoices.map((inv) => {
                  const status = inv.status || 'Open';
                  const normalizedStatus = status.toUpperCase();
                  return (
                    <tr key={inv.id} className="hover:bg-surface-tertiary/40">
                      <td className="px-4 py-3 font-bold text-primary">
                        {inv.invoiceNumber || inv.id.slice(0, 8)}
                      </td>
                      <td className="px-4 py-3">
                        {inv.dueDate ? new Date(inv.dueDate).toLocaleDateString() : '—'}
                      </td>
                      <td className="px-4 py-3 font-bold">{formatAmount(inv.totalAmount)}</td>
                      <td className="px-4 py-3 text-emerald-600 font-semibold">{formatAmount(inv.paidAmount)}</td>
                      <td className="px-4 py-3 font-bold text-red-600">{formatAmount(inv.balanceAmount ?? inv.totalAmount)}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-bold ${
                            normalizedStatus === 'PAID'
                              ? 'bg-emerald-50 text-emerald-700'
                              : normalizedStatus === 'PARTIAL'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-red-50 text-red-700'
                          }`}
                        >
                          {formatInvoiceStatus(status)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {isInvoiceWritable(inv) && (
                            <Button variant="ghost" size="sm" onClick={() => handleOpenPayment(inv)}>
                              {isAr ? 'تحصيل' : 'Pay'}
                            </Button>
                          )}
                          {isInvoiceWritable(inv) && (
                            <Button variant="ghost" size="sm" onClick={() => handleOpenWaive(inv)}>
                              {isAr ? 'خصم' : 'Waive'}
                            </Button>
                          )}
                          {normalizedStatus !== 'CANCELLED' && (
                            <button
                              type="button"
                              onClick={() => handleCancelInvoice(inv)}
                              className="text-red-600 hover:underline text-xs font-semibold ms-1"
                            >
                              {isAr ? 'إلغاء' : 'Cancel'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 2. Ledger Timeline Section */}
      <div className="rounded-2xl border border-border-strong bg-surface-primary p-5 shadow-theme-xs space-y-4">
        <h3 className="text-sm font-bold text-text-primary border-b border-border-light pb-3">
          {isAr ? 'كشف الحساب المالي (الدفتر)' : 'Financial Ledger Timeline'}
        </h3>

        {ledgerQuery.isLoading ? (
          <div className="p-8 text-center text-xs text-text-secondary">
            {isAr ? 'جاري تحميل كشف الحساب…' : 'Loading financial ledger…'}
          </div>
        ) : ledgerQuery.isError ? (
          <div className="p-8 text-center text-sm text-text-secondary" role="alert">
            <p>{isAr ? 'تعذر تحميل كشف الحساب. حاول مرة تانية.' : 'Could not load the statement. Please try again.'}</p>
            <Button onClick={() => ledgerQuery.refetch()}>{isAr ? 'إعادة المحاولة' : 'Try again'}</Button>
          </div>
        ) : ledgerEntries.length === 0 ? (
          <div className="p-8 text-center text-xs text-text-secondary border border-dashed border-border-strong rounded-xl">
            {isAr ? 'لا توجد حركات مالية مسجلة لهذا الطالب' : 'No financial ledger movements recorded for this student'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-surface-tertiary border-b border-border-light text-text-secondary font-semibold">
                <tr>
                  <th className="px-4 py-2.5 text-start">{isAr ? 'التاريخ' : 'Date'}</th>
                  <th className="px-4 py-2.5 text-start">{isAr ? 'الوصف' : 'Description'}</th>
                  <th className="px-4 py-2.5 text-start">{isAr ? 'مدين' : 'Debit'}</th>
                  <th className="px-4 py-2.5 text-start">{isAr ? 'دائن' : 'Credit'}</th>
                  <th className="px-4 py-2.5 text-start">{isAr ? 'الرصيد التراكمي' : 'Running Balance'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-light text-text-primary">
                {ledgerEntries.map((row: StudentLedgerEntry) => (
                  <tr key={row.id} className="hover:bg-surface-tertiary/40">
                    <td className="px-4 py-2.5 font-semibold">
                      {row.date ? new Date(row.date).toLocaleDateString(locale) : '—'}
                    </td>
                    <td className="px-4 py-2.5 font-medium">
                      <span className="block">{movementLabel(row.entryType)}</span>
                      {(row.note || row.reference) && <span className="text-text-secondary">{row.note || row.reference}</span>}
                    </td>
                    <td className="px-4 py-2.5 font-bold text-amber-600">
                      {row.direction === 'DEBIT' ? formatAmount(row.amount) : '—'}
                    </td>
                    <td className="px-4 py-2.5 font-bold text-emerald-600">
                      {row.direction === 'CREDIT' ? formatAmount(row.amount) : '—'}
                    </td>
                    <td className="px-4 py-2.5 font-bold text-text-primary">
                      {formatAmount(row.balanceAfter)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Record Payment Modal */}
      <Modal isOpen={isPaymentModalOpen} onClose={() => setIsPaymentModalOpen(false)} className="max-w-md p-6">
        <form onSubmit={handlePostPaymentSubmit} className="space-y-4">
          <h3 className="text-lg font-bold text-text-primary border-b border-border-light pb-3">
            {isAr ? 'تسجيل دفعة مالية / تحصيل' : 'Record Payment Collection'}
          </h3>

          <div>
            <label className="text-xs font-semibold block mb-1">
              {isAr ? 'الفاتورة المستهدفة' : 'Target Invoice'}
            </label>
            <NativeSelect
              value={paymentForm.invoiceId}
              onChange={(e) => {
                const invId = e.target.value;
                const inv = invoices.find((i) => i.id === invId);
                setPaymentForm((p) => ({
                  ...p,
                  invoiceId: invId,
                  amount: inv ? String(inv.balanceAmount ?? inv.totalAmount ?? '') : p.amount,
                }));
              }}
            >
              <option value="">{isAr ? 'اختر الفاتورة المستهدفة…' : 'Select target invoice…'}</option>
                {invoices.filter(isInvoiceWritable).map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.invoiceNumber || inv.id.slice(0, 8)} — (متبقي {inv.balanceAmount ?? inv.totalAmount} {currency})
                </option>
              ))}
            </NativeSelect>
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1">
              {isAr ? `المبلغ المحصل (${currency})` : `Amount Paid (${currency})`}
            </label>
            <Input
              type="number"
              value={paymentForm.amount}
              onChange={(e) => setPaymentForm((p) => ({ ...p, amount: e.target.value }))}
              placeholder="0.00"
              required
            />
          </div>

          <div>
            <label className="hidden">
              {isAr ? 'ØªØ§Ø±ÙŠØ® Ø§Ù„ØªØ³ÙˆÙŠØ©' : 'Effective Date'}
            </label>
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1">
              {isAr ? 'طريقة الدفع' : 'Payment Method'}
            </label>
            <NativeSelect
              value={paymentForm.paymentMethod}
              onChange={(e) => setPaymentForm((p) => ({ ...p, paymentMethod: e.target.value }))}
            >
              <option value="Cash">{isAr ? 'نقدي (Cash)' : 'Cash'}</option>
              <option value="Card">{isAr ? 'بطاقة ائتمان / POS' : 'Card'}</option>
              <option value="Online">{isAr ? 'دفع إلكتروني (Online)' : 'Online'}</option>
              <option value="BankTransfer">{isAr ? 'تحويل بنكي' : 'Bank Transfer'}</option>
            </NativeSelect>
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1">
              {isAr ? 'رقم الإيصال / المرجع' : 'Receipt / Reference #'}
            </label>
            <Input
              value={paymentForm.receiptNumber}
              onChange={(e) => setPaymentForm((p) => ({ ...p, receiptNumber: e.target.value }))}
              placeholder="e.g., RCT-2026-99"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-border-light">
            <Button variant="ghost" type="button" onClick={() => setIsPaymentModalOpen(false)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button variant="primary" type="submit" disabled={postPaymentMutation.isPending}>
              {isAr ? 'تأكيد التحصيل' : 'Post Payment'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Generate Invoice Modal */}
      <Modal isOpen={isInvoiceModalOpen} onClose={() => setIsInvoiceModalOpen(false)} className="max-w-md p-6">
        <form onSubmit={handleGenerateInvoiceSubmit} className="space-y-4">
          <h3 className="text-lg font-bold text-text-primary border-b border-border-light pb-3">
            {isAr ? 'إصدار فاتورة رسوم دراسية' : 'Generate Student Fee Invoice'}
          </h3>

          <div>
            <label className="text-xs font-semibold block mb-1">
              {isAr ? 'هيكل الرسوم الدراسية' : 'Fee Structure'}
            </label>
            <NativeSelect
              value={invoiceForm.structureId}
              onChange={(e) => setInvoiceForm((p) => ({ ...p, structureId: e.target.value }))}
              required
            >
              <option value="">{isAr ? 'اختر هيكل الرسوم…' : 'Select fee structure…'}</option>
              {structures.map((s: any) => (
                <option key={s.id} value={s.id}>
                  {isAr && s.nameAr ? s.nameAr : s.name || s.title} ({s.amount || s.totalAmount || 0} {currency})
                </option>
              ))}
            </NativeSelect>
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1">
              {isAr ? 'تاريخ الاستحقاق' : 'Due Date'}
            </label>
            <DatePicker
              value={invoiceForm.dueDate}
              onChange={(val) => setInvoiceForm((p) => ({ ...p, dueDate: val }))}
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-border-light">
            <Button variant="ghost" type="button" onClick={() => setIsInvoiceModalOpen(false)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button variant="primary" type="submit" disabled={generateInvoiceMutation.isPending}>
              {isAr ? 'تأكيد الإصدار' : 'Generate Invoice'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Adjustment Modal */}
      <Modal isOpen={isAdjustmentModalOpen} onClose={() => setIsAdjustmentModalOpen(false)} className="max-w-md p-6">
        <form onSubmit={handleAdjustmentSubmit} className="space-y-4">
          <h3 className="text-lg font-bold text-text-primary border-b border-border-light pb-3">
            {isAr ? 'إضافة تسوية مالية' : 'Add Financial Adjustment'}
          </h3>

          <div>
            <label className="text-xs font-semibold block mb-1">
              {isAr ? 'نوع التسوية' : 'Adjustment Type'}
            </label>
            <NativeSelect
              value={adjustmentForm.type}
              onChange={(e) => setAdjustmentForm((p) => ({ ...p, type: e.target.value }))}
            >
              <option value="Credit">{isAr ? 'دائن / خصم (Credit)' : 'Credit (Deduct Fee)'}</option>
              <option value="Debit">{isAr ? 'مدين / إضافة (Debit)' : 'Debit (Add Fee)'}</option>
            </NativeSelect>
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1">
              {isAr ? `المبلغ (${currency})` : `Amount (${currency})`}
            </label>
            <Input
              type="number"
              value={adjustmentForm.amount}
              onChange={(e) => setAdjustmentForm((p) => ({ ...p, amount: e.target.value }))}
              required
            />
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1">
              {isAr ? 'سبب التسوية' : 'Adjustment Reason'}
            </label>
            <Input
              value={adjustmentForm.reason}
              onChange={(e) => setAdjustmentForm((p) => ({ ...p, reason: e.target.value }))}
              placeholder={isAr ? 'مثال: خصم تفوق رياضي' : 'e.g., Merit Discount'}
              required
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-border-light">
            <Button variant="ghost" type="button" onClick={() => setIsAdjustmentModalOpen(false)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1">
              {isAr ? 'تاريخ التسوية' : 'Effective Date'}
            </label>
            <DatePicker
              value={adjustmentForm.effectiveDate}
              onChange={(val) => setAdjustmentForm((p) => ({ ...p, effectiveDate: val }))}
            />
          </div>

          <div className="flex justify-end gap-3">
            <Button variant="primary" type="submit" disabled={createAdjustmentMutation.isPending}>
              {isAr ? 'تأكيد التسوية' : 'Post Adjustment'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Waive Balance Modal */}
      <Modal isOpen={isWaiveModalOpen} onClose={() => setIsWaiveModalOpen(false)} className="max-w-md p-6">
        <form onSubmit={handleWaiveSubmit} className="space-y-4">
          <h3 className="text-lg font-bold text-text-primary border-b border-border-light pb-3">
            {isAr ? 'إعفاء / خصم من الفاتورة' : 'Waive / Discount Invoice Balance'}
          </h3>

          <div>
            <label className="text-xs font-semibold block mb-1">
              {isAr ? `مبلغ الخصم / الإعفاء (${currency})` : `Waived Amount (${currency})`}
            </label>
            <Input
              type="number"
              value={waiveForm.waiveAmount}
              onChange={(e) => setWaiveForm((p) => ({ ...p, waiveAmount: e.target.value }))}
              required
            />
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1">
              {isAr ? 'سبب الإعفاء' : 'Reason'}
            </label>
            <Input
              value={waiveForm.reason}
              onChange={(e) => setWaiveForm((p) => ({ ...p, reason: e.target.value }))}
              placeholder={isAr ? 'سبب الخصم أو الإعفاء' : 'Reason for waiving'}
              required
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-border-light">
            <Button variant="ghost" type="button" onClick={() => setIsWaiveModalOpen(false)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button variant="primary" type="submit" disabled={waiveBalanceMutation.isPending}>
              {isAr ? 'تأكيد الخصم' : 'Confirm Waive'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default FeesAccountTab;
