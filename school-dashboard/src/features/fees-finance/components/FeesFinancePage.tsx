/* eslint-disable react-hooks/set-state-in-effect */
'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { StudentNameWithCode } from '@/components/common/StudentNameWithCode';
import { Link } from '@/i18n/navigation';
import { useQuery } from '@tanstack/react-query';
import Alert from '@/components/ui/alert/Alert';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import DatePicker from '@/components/ui/date-picker';
import Select from '@/components/form/Select';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import DataTable from '@/components/ui/data-table/DataTable';
import { Modal } from '@/components/ui/modal';
import {
  useCloseDay,
  useCancelInvoice,
  useCreateAdjustment,
  useCreateFeeStructure,
  useFinanceExceptions,
  useDayCloseSummary,
  useFeeInvoice,
  useFeeInvoices,
  useFeeStructures,
  useFeePaymentPlans,
  useGenerateInvoices,
  useInvoiceTimeline,
  useLockInvoice,
  usePostPayment,
  useReallocatePayment,
  useRecalculateOverdue,
  useReminderCandidates,
  useReopenInvoice,
  useReversePayment,
  useStudentLedger,
  useUnlockInvoice,
  useWaiveInvoiceBalance,
} from '@/lib/api/hooks/use-fees-finance';
import { useAcademicTerms } from '@/lib/api/hooks/use-academic-terms';
import { useMe } from '@/lib/api/hooks/use-auth';
import { feesFinanceApi } from '@/lib/api/fees-finance';
import type { FeeInvoiceStatus, ReversePaymentDto } from '@/types/fees-finance';
import { SiblingPolicyCard } from './SiblingPolicyCard';
import { SiblingDiscountPreviewModal } from './SiblingDiscountPreviewModal';

function today() {
  return new Date().toISOString().slice(0, 10);
}

function idempotencyKey() {
  return `pay_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

type FinanceWorkspaceTab =
  | 'overview'
  | 'siblingPolicy'
  | 'payments'
  | 'adjustments'
  | 'dayClose'
  | 'ledger'
  | 'accounting'
  | 'paymentPlans';

type FeesFinancePageProps = {
  initialTab?: FinanceWorkspaceTab;
};

export default function FeesFinancePage({ initialTab = 'overview' }: FeesFinancePageProps) {
  const locale = useLocale();
  const t = useTranslations('feesFinance');
  const tCommon = useTranslations('common');
  const tAcademicYears = useTranslations('academicYears');
  const [workspaceSuccess, setWorkspaceSuccess] = useState('');
  const [workspaceError, setWorkspaceError] = useState('');
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const activeTab = initialTab;
  const [isStructureModalOpen, setStructureModalOpen] = useState(false);
  const [isGenerateModalOpen, setGenerateModalOpen] = useState(false);
  const [siblingPreviewModalOpen, setSiblingPreviewModalOpen] = useState(false);
  const [isPaymentModalOpen, setPaymentModalOpen] = useState(false);
  const [isAdjustmentModalOpen, setAdjustmentModalOpen] = useState(false);
  const [invoiceLookupLabels, setInvoiceLookupLabels] = useState<Record<string, string>>({});
  const [invoiceLookupStudentIds, setInvoiceLookupStudentIds] = useState<Record<string, string>>({});
  const [invoiceLookupWriteState, setInvoiceLookupWriteState] = useState<
    Record<string, { status?: FeeInvoiceStatus; balanceAmount?: number; lifecycle?: { isLocked?: boolean; isVoided?: boolean } }>
  >({});

  const [structureForm, setStructureForm] = useState({
    scope: 'School',
    feeType: 'Tuition',
    title: '',
    amount: '',
    installments: '1',
    academicYearId: '',
    gradeLevelId: '',
    classId: '',
  });
  const [invoiceFilters, setInvoiceFilters] = useState<{ page: number; limit: number; status: '' | FeeInvoiceStatus }>({
    page: 1,
    limit: 20,
    status: '',
  });
  const [invoiceStudentFilter, setInvoiceStudentFilter] = useState('');
  const [generateForm, setGenerateForm] = useState({
    structureId: '',
    classId: '',
    gradeLevelId: '',
    dueDate: today(),
    termIds: [] as string[],
    paymentOptionId: '',
    applySiblingDiscounts: true,
  });
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | undefined>();
  const [selectedLedgerStudentId, setSelectedLedgerStudentId] = useState('');
  const [paymentForm, setPaymentForm] = useState({ invoiceId: '', studentId: '', amount: '', method: 'Cash', referenceNo: '', note: '' });
  const [adjustmentForm, setAdjustmentForm] = useState({ invoiceId: '', studentId: '', type: 'Credit', amount: '', reason: '', effectiveDate: today() });

  const [invoiceActionReason, setInvoiceActionReason] = useState('');
  const [waiveAmount, setWaiveAmount] = useState('');
  const [reminderFilters, setReminderFilters] = useState({ daysOverdueMin: 1, page: 1, limit: 20 });
  const [dayCloseDate, setDayCloseDate] = useState(today());
  const [receiptPaymentId, setReceiptPaymentId] = useState('');
  const [closeDayCashierUserId, setCloseDayCashierUserId] = useState('');
  const [reverseForm, setReverseForm] = useState({ paymentId: '', amount: '', reason: '' });
  const [pendingReversal, setPendingReversal] = useState<{ id: string; payload: ReversePaymentDto } | null>(null);
  const [reversalStorageError, setReversalStorageError] = useState(false);
  const user = useMe().data?.user;
  const reversalStorageKey = user?.id && user.schoolId ? `school:reversal:${user.schoolId}:${user.id}` : null;
  const [reallocateForm, setReallocateForm] = useState({ paymentId: '', allocationsCsv: '', reason: '' });
  const [exceptionFilters, setExceptionFilters] = useState({ page: 1, limit: 20 });

  useEffect(() => {
    setPendingReversal(null);
    setReversalStorageError(false);
    setReverseForm({ paymentId: '', amount: '', reason: '' });
    if (!reversalStorageKey) return;
    try {
      const raw = sessionStorage.getItem(reversalStorageKey);
      if (!raw) return;
      const saved = JSON.parse(raw) as { id?: unknown; payload?: Partial<ReversePaymentDto> };
      if (typeof saved.id !== 'string' || typeof saved.payload?.amount !== 'number' || !Number.isFinite(saved.payload.amount) || saved.payload.amount <= 0 || typeof saved.payload.reason !== 'string' || typeof saved.payload.idempotencyKey !== 'string' || !saved.payload.idempotencyKey) {
        setReversalStorageError(true);
        return;
      }
      const pending = { id: saved.id, payload: saved.payload as ReversePaymentDto };
      setPendingReversal(pending);
      setReverseForm({ paymentId: pending.id, amount: String(pending.payload.amount), reason: pending.payload.reason });
    } catch {
      setReversalStorageError(true);
    }
  }, [reversalStorageKey]);

  const structuresQuery = useFeeStructures({ page: 1, limit: 100 });
  const invoicesQuery = useFeeInvoices({
    page: invoiceFilters.page,
    limit: invoiceFilters.limit,
    status: invoiceFilters.status || undefined,
    studentId: invoiceStudentFilter || undefined,
    search: invoiceSearch.trim() || undefined,
  });
  const invoiceDetailsQuery = useFeeInvoice(selectedInvoiceId);
  const ledgerQuery = useStudentLedger(selectedLedgerStudentId || undefined, { page: 1, limit: 50 });
  const remindersQuery = useReminderCandidates(reminderFilters);
  const dayCloseQuery = useDayCloseSummary({ date: dayCloseDate }, Boolean(dayCloseDate));
  const exceptionsQuery = useFinanceExceptions(exceptionFilters);
  const timelineQuery = useInvoiceTimeline(selectedInvoiceId);
  const receiptQuery = useQuery({
    queryKey: ['fees-finance', 'receipt', receiptPaymentId],
    queryFn: () => feesFinanceApi.getReceipt(receiptPaymentId).then((res) => res.data),
    enabled: Boolean(receiptPaymentId),
  });

  const createStructureMutation = useCreateFeeStructure();
  const generateInvoicesMutation = useGenerateInvoices();
  const postPaymentMutation = usePostPayment();
  const createAdjustmentMutation = useCreateAdjustment();
  const lockInvoiceMutation = useLockInvoice();
  const unlockInvoiceMutation = useUnlockInvoice();
  const cancelInvoiceMutation = useCancelInvoice();
  const reopenInvoiceMutation = useReopenInvoice();
  const waiveInvoiceMutation = useWaiveInvoiceBalance();
  const recalculateOverdueMutation = useRecalculateOverdue();
  const closeDayMutation = useCloseDay();
  const reversePaymentMutation = useReversePayment();
  const reallocatePaymentMutation = useReallocatePayment();

  const isAnyLoading =
    structuresQuery.isLoading ||
    invoicesQuery.isLoading ||
    invoiceDetailsQuery.isLoading ||
    ledgerQuery.isLoading ||
    remindersQuery.isLoading ||
    dayCloseQuery.isLoading ||
    exceptionsQuery.isLoading ||
    timelineQuery.isLoading ||
    receiptQuery.isLoading;

  const mutationBusy =
    createStructureMutation.isPending ||
    generateInvoicesMutation.isPending ||
    postPaymentMutation.isPending ||
    createAdjustmentMutation.isPending ||
    lockInvoiceMutation.isPending ||
    unlockInvoiceMutation.isPending ||
    cancelInvoiceMutation.isPending ||
    reopenInvoiceMutation.isPending ||
    waiveInvoiceMutation.isPending ||
    recalculateOverdueMutation.isPending ||
    closeDayMutation.isPending ||
    reversePaymentMutation.isPending ||
    reallocatePaymentMutation.isPending;

  const extractApiMessage = (error: unknown): string | null => {
    if (!error || typeof error !== 'object') {
      return null;
    }

    const maybeAxiosError = error as {
      response?: { data?: { message?: string | string[]; error?: string } };
      message?: string;
    };
    const responseMessage = maybeAxiosError.response?.data?.message;

    if (Array.isArray(responseMessage) && responseMessage.length) {
      return responseMessage.join(', ');
    }

    if (typeof responseMessage === 'string' && responseMessage.trim()) {
      return responseMessage;
    }

    if (typeof maybeAxiosError.response?.data?.error === 'string' && maybeAxiosError.response.data.error.trim()) {
      return maybeAxiosError.response.data.error;
    }

    if (typeof maybeAxiosError.message === 'string' && maybeAxiosError.message.trim()) {
      return maybeAxiosError.message;
    }

    return null;
  };

  const extractFirstErrorMessage = (errors: unknown[]): string | null => {
    for (const item of errors) {
      const message = extractApiMessage(item);
      if (message) {
        return message;
      }
    }
    return null;
  };

  const errorMessage =
    workspaceError ||
    extractFirstErrorMessage([
      structuresQuery.error,
      invoicesQuery.error,
      invoiceDetailsQuery.error,
      ledgerQuery.error,
      remindersQuery.error,
      dayCloseQuery.error,
      exceptionsQuery.error,
      timelineQuery.error,
      receiptQuery.error,
      createStructureMutation.error,
      generateInvoicesMutation.error,
      postPaymentMutation.error,
      createAdjustmentMutation.error,
      lockInvoiceMutation.error,
      unlockInvoiceMutation.error,
      cancelInvoiceMutation.error,
      reopenInvoiceMutation.error,
      waiveInvoiceMutation.error,
      recalculateOverdueMutation.error,
      closeDayMutation.error,
      reversePaymentMutation.error,
      reallocatePaymentMutation.error,
    ]);

  const parseAllocationsCsv = (raw: string) =>
    raw
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
      .map((pair) => {
        const [installmentId, amount] = pair.split(':').map((x) => x.trim());
        return { installmentId, amount: Number(amount) };
      })
      .filter((item) => item.installmentId && Number.isFinite(item.amount) && item.amount > 0);

  const loadInvoiceOptions = useCallback(async (search: string) => {
    const response = await feesFinanceApi.listInvoices({
      page: 1,
      limit: 20,
      search: search.trim() || undefined,
    });
    const rows = response.data.data || [];

    setInvoiceLookupLabels((prev) => {
      const next = { ...prev };
      for (const row of rows as any[]) {
        next[row.id] = row.invoiceNumber;
      }
      return next;
    });
    setInvoiceLookupStudentIds((prev) => {
      const next = { ...prev };
      for (const row of rows as any[]) {
        next[row.id] = row.studentId;
      }
      return next;
    });
    setInvoiceLookupWriteState((prev) => {
      const next = { ...prev };
      for (const row of rows as any[]) {
        next[row.id] = {
          status: row.status,
          balanceAmount: row.balanceAmount,
          lifecycle: row.lifecycle,
        };
      }
      return next;
    });

    return (rows as any[]).map((row) => ({
      value: row.id,
      label: row.invoiceNumber,
      description: row.studentName,
    }));
  }, []);

  const selectedStructure = useMemo(
    () => (structuresQuery.data?.data || []).find((item: any) => item.id === generateForm.structureId) || null,
    [generateForm.structureId, structuresQuery.data],
  );
  const paymentPlansQuery = useFeePaymentPlans({
    academicYearId: selectedStructure?.academicYearId || undefined,
    status: 'Active',
  });
  const availablePaymentOptions = useMemo(() => {
    const plans = paymentPlansQuery.data || [];
    const matchingPlan = plans.find((plan) => plan.scopeKey === `CLASS:${selectedStructure?.classId}`)
      || plans.find((plan) => plan.scopeKey === `GRADE:${selectedStructure?.gradeLevelId}`)
      || plans.find((plan) => plan.scopeKey === 'SCHOOL');
    return matchingPlan?.options.filter((option) => option.isEnabled !== false) || [];
  }, [paymentPlansQuery.data, selectedStructure]);
  const selectedPaymentOption = useMemo(
    () => availablePaymentOptions.find((option) => option.id === generateForm.paymentOptionId),
    [availablePaymentOptions, generateForm.paymentOptionId],
  );
  const scheduledDueDate = useMemo(() => {
    if (!selectedPaymentOption || selectedPaymentOption.isFullPayment || !selectedPaymentOption.installments.length) {
      return '';
    }
    const lastInstallment = selectedPaymentOption.installments[selectedPaymentOption.installments.length - 1];
    return lastInstallment.dueDate.slice(0, 10);
  }, [selectedPaymentOption]);
  const lastSeededStructureId = useRef('');
  const academicTermsQuery = useAcademicTerms(selectedStructure?.academicYearId || '');
  const selectedStructureTerms = useMemo(
    () =>
      (academicTermsQuery.data || []).map((term: any) => ({
        value: term.id,
        label: term.nameAr || term.name,
      })),
    [academicTermsQuery.data],
  );

  useEffect(() => {
    if (!selectedStructure?.id || !selectedStructureTerms.length) return;
    if (lastSeededStructureId.current === selectedStructure.id) return;
    lastSeededStructureId.current = selectedStructure.id;
    setGenerateForm((prev) => ({
      ...prev,
      termIds: selectedStructureTerms.map((term) => term.value),
    }));
  }, [selectedStructure?.id, selectedStructureTerms]);

  useEffect(() => {
    if (!scheduledDueDate) return;
    setGenerateForm((prev) => (prev.dueDate === scheduledDueDate ? prev : { ...prev, dueDate: scheduledDueDate }));
  }, [scheduledDueDate]);

  const invoices = useMemo(() => invoicesQuery.data?.data || [], [invoicesQuery.data]);
  const studentOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const inv of invoices) {
      if (!map.has(inv.studentId)) map.set(inv.studentId, inv.studentName);
    }
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [invoices]);

  const selectedInvoice = useMemo(
    () => invoices.find((x) => x.id === selectedInvoiceId),
    [invoices, selectedInvoiceId],
  );

  const getInvoiceLabel = (invoiceId?: string) => {
    if (!invoiceId) return undefined;
    return invoiceLookupLabels[invoiceId] || invoices.find((x) => x.id === invoiceId)?.invoiceNumber;
  };

  const getInvoiceStudentId = (invoiceId?: string) => {
    if (!invoiceId) return undefined;
    return invoiceLookupStudentIds[invoiceId] || invoices.find((x) => x.id === invoiceId)?.studentId;
  };

  const getInvoiceSnapshot = (invoiceId?: string) => {
    if (!invoiceId) return undefined;
    if (selectedInvoiceId === invoiceId && invoiceDetailsQuery.data) {
      return invoiceDetailsQuery.data;
    }
    return invoices.find((x) => x.id === invoiceId) || invoiceLookupWriteState[invoiceId];
  };

  const getWriteBlockedReason = (invoiceId?: string) => {
    const invoice = getInvoiceSnapshot(invoiceId);
    if (!invoice) return null;
    const isLocked = Boolean(invoice.lifecycle?.isLocked);
    const isVoided = Boolean(invoice.lifecycle?.isVoided);
    const isPaid = invoice.status === 'Paid';
    const noBalance = typeof invoice.balanceAmount === 'number' && invoice.balanceAmount <= 0;

    if (isVoided) return 'Voided invoice does not accept writes';
    if (isLocked) return 'Locked invoice does not accept writes';
    if (isPaid || noBalance) return 'Closed/paid invoice does not accept writes';
    return null;
  };

  const installmentOptions = useMemo(
    () =>
      (invoiceDetailsQuery.data?.installments || []).map((row) => ({
        value: row.id,
        label: `#${row.sequenceNo} | ${row.status} | ${row.balance}`,
      })),
    [invoiceDetailsQuery.data],
  );

  const paymentOptions = useMemo(
    () =>
      (invoiceDetailsQuery.data?.payments || []).map((row) => ({
        value: row.id,
        label: `${row.receiptNumber} | ${row.method} | ${row.amount}`,
      })),
    [invoiceDetailsQuery.data],
  );

  const invoiceCounts = useMemo(() => {
    const total = invoices.length;
    const paid = invoices.filter((x) => x.status === 'Paid').length;
    const overdue = invoices.filter((x) => x.status === 'Overdue').length;
    const open = invoices.filter((x) => x.status === 'Open' || x.status === 'Partial').length;
    return { total, paid, overdue, open };
  }, [invoices]);

  const invoiceColumns = useMemo(
    () => [
      { id: 'invoice', header: t('invoices.invoice'), accessor: (row: any) => row.invoiceNumber },
      { id: 'student', header: t('invoices.student'), accessor: (row: any) => locale === 'ar' ? row.studentNameAr || row.studentName : row.studentName, cell: (row: any) => <StudentNameWithCode name={locale === 'ar' ? row.studentNameAr || row.studentName : row.studentName} code={row.studentCode} /> },
      { id: 'total', header: t('invoices.total'), accessor: (row: any) => row.totalAmount },
      { id: 'paid', header: t('invoices.paid'), accessor: (row: any) => row.paidAmount },
      { id: 'balance', header: t('invoices.balance'), accessor: (row: any) => row.balanceAmount },
      {
        id: 'status',
        header: t('invoices.status'),
        accessor: (row: any) => row.status,
        cell: (_row: any, status: string) => (
          <span className='rounded-full bg-surface-tertiary px-2 py-1 text-xs font-semibold'>{status}</span>
        ),
      },
    ],
    [t, locale],
  );

  useEffect(() => {
    if (!selectedInvoiceId && invoices.length) {
      setSelectedInvoiceId(invoices[0].id);
    }
  }, [invoices, selectedInvoiceId]);

  useEffect(() => {
    if (!selectedInvoiceId || !selectedInvoice) return;
    setPaymentForm((prev) => ({ ...prev, invoiceId: selectedInvoiceId, studentId: selectedInvoice.studentId }));
    setAdjustmentForm((prev) => ({ ...prev, invoiceId: selectedInvoiceId, studentId: selectedInvoice.studentId }));
    if (!selectedLedgerStudentId) {
      setSelectedLedgerStudentId(selectedInvoice.studentId);
    }
  }, [selectedInvoiceId, selectedInvoice, selectedLedgerStudentId]);

  const confirmAction = (label: string) => {
    if (typeof window === 'undefined') return true;
    return window.confirm(label);
  };

  const tabItems: Array<{ key: FinanceWorkspaceTab; label: string; href: string; highRisk?: boolean }> = [
    { key: 'overview', label: t('workspace.tabs.overview'), href: '/admin/fees-finance' },
    { key: 'siblingPolicy', label: t('siblingPolicy.tabTitle'), href: '/admin/fees-finance/sibling-policy' },
    { key: 'payments', label: t('workspace.tabs.payments'), href: '/admin/fees-finance/payments' },
    { key: 'adjustments', label: t('workspace.tabs.adjustments'), href: '/admin/fees-finance/adjustments', highRisk: true },
    { key: 'dayClose', label: t('workspace.tabs.dayClose'), href: '/admin/fees-finance/day-close', highRisk: true },
    { key: 'ledger', label: t('workspace.tabs.ledger'), href: '/admin/fees-finance/ledger' },
    { key: 'accounting', label: t('workspace.tabs.accounting'), href: '/admin/fees-finance/accounting' },
    { key: 'paymentPlans', label: t('workspace.tabs.paymentPlans'), href: '/admin/fees-finance/payment-plans' },
  ];

  const structureAmount = Number(structureForm.amount);
  const structureInstallments = Number(structureForm.installments);
  const generateHasScope = Boolean(generateForm.classId || generateForm.gradeLevelId);
  const paymentAmount = Number(paymentForm.amount);
  const adjustmentAmount = Number(adjustmentForm.amount);
  const reverseAmount = Number(reverseForm.amount);
  const closeDayAllowed = Boolean(dayCloseDate) && !closeDayMutation.isPending;

  const isStructureValid =
    Boolean(structureForm.feeType.trim()) &&
    Boolean(structureForm.title.trim()) &&
    Number.isFinite(structureAmount) &&
    structureAmount > 0 &&
    Number.isFinite(structureInstallments) &&
    structureInstallments >= 1 &&
    Boolean(structureForm.academicYearId.trim());

  const isGenerateValid =
    Boolean(generateForm.structureId) &&
    Boolean(generateForm.dueDate) &&
    generateHasScope;

  const isPaymentValid =
    Boolean(paymentForm.invoiceId) &&
    Number.isFinite(paymentAmount) &&
    paymentAmount > 0 &&
    Boolean(paymentForm.method);

  const isAdjustmentValid =
    Boolean(adjustmentForm.invoiceId) &&
    Number.isFinite(adjustmentAmount) &&
    adjustmentAmount > 0 &&
    Boolean(adjustmentForm.reason.trim()) &&
    Boolean(adjustmentForm.effectiveDate);
  const paymentWriteBlockedReason = getWriteBlockedReason(paymentForm.invoiceId);
  const adjustmentWriteBlockedReason = getWriteBlockedReason(adjustmentForm.invoiceId);

  const isReverseValid =
    Boolean(reverseForm.paymentId) &&
    Number.isFinite(reverseAmount) &&
    reverseAmount > 0 &&
    Boolean(reverseForm.reason.trim());

  return (
    <div className='space-y-6'>
      <div className='rounded-2xl border border-border-light bg-surface-primary p-5'>
        <h1 className='text-2xl font-bold text-text-primary'>{t('title')}</h1>
        <p className='text-sm text-text-secondary'>{t('subtitle')}</p>
        <div className='mt-4 grid gap-3 md:grid-cols-4'>
          <div className='rounded-xl border border-border-light bg-surface-tertiary p-3'>
            <p className='text-xs text-text-secondary'>{t('kpis.totalCurrentPage')}</p>
            <p className='text-2xl font-semibold'>{invoiceCounts.total}</p>
          </div>
          <div className='rounded-xl border border-border-light bg-surface-tertiary p-3'>
            <p className='text-xs text-text-secondary'>{t('kpis.openPartial')}</p>
            <p className='text-2xl font-semibold'>{invoiceCounts.open}</p>
          </div>
          <div className='rounded-xl border border-border-light bg-surface-tertiary p-3'>
            <p className='text-xs text-text-secondary'>{t('kpis.overdue')}</p>
            <p className='text-2xl font-semibold text-error-dark'>{invoiceCounts.overdue}</p>
          </div>
          <div className='rounded-xl border border-border-light bg-surface-tertiary p-3'>
            <p className='text-xs text-text-secondary'>{t('kpis.paid')}</p>
            <p className='text-2xl font-semibold text-success-dark'>{invoiceCounts.paid}</p>
          </div>
        </div>
      </div>

      {errorMessage ? <Alert variant='error' title={t('states.errorTitle')} message={String(errorMessage)} /> : null}
      {workspaceSuccess ? <Alert variant='success' title={t('alerts.successTitle')} message={workspaceSuccess} /> : null}
      {isAnyLoading ? <Alert variant='info' title={t('states.loadingTitle')} message={t('states.loadingMessage')} /> : null}

      <section className='rounded-2xl border border-border-light bg-surface-primary p-4'>
        <div className='flex flex-wrap gap-2'>
          {tabItems.map((tab) => (
            <Link
              key={tab.key}
              href={tab.href}
              className={`rounded-full border px-3 py-2 text-sm transition-colors ${
                activeTab === tab.key
                  ? tab.highRisk
                    ? 'border-error-dark bg-error-dark/10 text-error-dark'
                    : 'border-primary bg-primary/10 text-primary'
                  : 'border-border-light bg-surface-primary text-text-secondary hover:bg-surface-tertiary'
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </div>
        {(activeTab === 'adjustments' || activeTab === 'dayClose') ? (
          <p className='mt-3 text-xs text-error-dark'>{t('workspace.highRiskHint')}</p>
        ) : null}
      </section>

      {activeTab === 'siblingPolicy' ? (
        <SiblingPolicyCard onOpenPreview={() => setSiblingPreviewModalOpen(true)} />
      ) : null}

      {activeTab === 'overview' ? (
      <section className='rounded-2xl border border-border-light bg-surface-primary p-5'>
        <div className='grid gap-3 xl:grid-cols-6'>
          <Input
            placeholder={t('invoices.searchPlaceholder')}
            value={invoiceSearch}
            onChange={(e) => {
              setInvoiceSearch(e.target.value);
              setInvoiceFilters((prev) => ({ ...prev, page: 1 }));
            }}
          />
          <Select
            label={t('invoices.status')}
            value={invoiceFilters.status}
            onChange={(value) => setInvoiceFilters((p) => ({ ...p, status: value as '' | FeeInvoiceStatus }))}
            options={[
              { value: '', label: t('common.all') },
              { value: 'Open', label: t('invoices.statusOpen') },
              { value: 'Partial', label: t('invoices.statusPartial') },
              { value: 'Paid', label: t('invoices.statusPaid') },
              { value: 'Overdue', label: t('invoices.statusOverdue') },
            ]}
          />
          <Select
            label={t('invoices.student')}
            value={invoiceStudentFilter}
            onChange={(value) => {
              setInvoiceStudentFilter(value);
              setInvoiceFilters((p) => ({ ...p, page: 1 }));
            }}
            options={[{ value: '', label: t('common.all') }, ...studentOptions]}
          />
          <Select
            label={t('invoices.rows')}
            value={String(invoiceFilters.limit)}
            onChange={(value) => setInvoiceFilters((p) => ({ ...p, limit: Number(value), page: 1 }))}
            options={[
              { value: '10', label: '10' },
              { value: '20', label: '20' },
              { value: '50', label: '50' },
            ]}
          />
        </div>
      </section>
      ) : null}

      {activeTab === 'overview' ? (
      <section className='rounded-2xl border border-border-light bg-surface-primary p-5'>
        <h2 className='mb-3 text-lg font-semibold text-text-primary'>{t('workspace.tabs.overview')}</h2>
        <div className='grid gap-3 md:grid-cols-2'>
          <div className='rounded-xl border border-border-light bg-surface-tertiary p-4'>
            <p className='text-sm font-semibold text-text-primary'>{t('structures.title')}</p>
            <p className='mt-1 text-xs text-text-secondary'>{t('states.loadingMessage')}</p>
            <Button className='mt-3' onClick={() => setStructureModalOpen(true)}>
              {t('actions.createStructure')}
            </Button>
          </div>
          <div className='rounded-xl border border-border-light bg-surface-tertiary p-4'>
            <p className='text-sm font-semibold text-text-primary'>{t('invoices.generateTitle')}</p>
            <p className='mt-1 text-xs text-text-secondary'>{t('states.loadingMessage')}</p>
            <Button className='mt-3' onClick={() => setGenerateModalOpen(true)}>
              {t('actions.generateInvoices')}
            </Button>
          </div>
        </div>
      </section>
      ) : null}

      {activeTab === 'overview' ? (
      <section className='rounded-2xl border border-border-light bg-surface-primary p-5'>
        <h2 className='mb-3 text-lg font-semibold text-text-primary'>{t('invoices.listTitle')}</h2>
        <p className='text-sm text-text-secondary'>{t('invoices.detailsTitle')}</p>
      </section>
      ) : null}

      {activeTab === 'overview' ? (
      <section className='rounded-2xl border border-border-light bg-surface-primary p-5'>
        <h2 className='mb-3 text-lg font-semibold text-text-primary'>{t('invoices.listTitle')}</h2>
        <DataTable
          data={invoices}
          columns={invoiceColumns}
          getRowId={(row: any) => row.id}
          loading={invoicesQuery.isFetching}
          error={(invoicesQuery.error as any)?.message || null}
          emptyState={{ title: t('states.emptyInvoices') }}
          onRowClick={(row: any) => setSelectedInvoiceId(row.id)}
          pagination={{
            page: invoicesQuery.data?.page || invoiceFilters.page,
            limit: invoicesQuery.data?.limit || invoiceFilters.limit,
            total: invoicesQuery.data?.total || 0,
            totalPages: invoicesQuery.data?.totalPages || 1,
          }}
          onPageChange={(page) => setInvoiceFilters((prev) => ({ ...prev, page }))}
        />
      </section>
      ) : null}

      {activeTab === 'adjustments' ? (
      <section className='rounded-2xl border border-border-light bg-surface-primary p-5'>
        <h2 className='mb-3 text-lg font-semibold text-text-primary'>{t('slice2.invoiceLifecycleTitle')}</h2>
        <div className='grid gap-3 md:grid-cols-3'>
          <AsyncFilterCombobox
            label={t('payments.invoiceId')}
            value={selectedInvoiceId || ''}
            valueLabel={getInvoiceLabel(selectedInvoiceId)}
            placeholder={t('common.select')}
            searchPlaceholder={t('invoices.searchPlaceholder')}
            onChange={(value) => setSelectedInvoiceId(value || undefined)}
            loadOptions={loadInvoiceOptions}
            minChars={0}
            debounceMs={0}
          />
          <Input placeholder={t('slice2.reason')} value={invoiceActionReason} onChange={(e) => setInvoiceActionReason(e.target.value)} />
          <Input type='number' placeholder={t('slice2.waiveAmount')} value={waiveAmount} onChange={(e) => setWaiveAmount(e.target.value)} />
        </div>
        <div className='mt-3 flex flex-wrap gap-2'>
          <Button disabled={!selectedInvoiceId || mutationBusy} onClick={() => selectedInvoiceId && confirmAction(t('slice2.confirm.lock')) && lockInvoiceMutation.mutate({ id: selectedInvoiceId, payload: { reason: invoiceActionReason || undefined } }, { onSuccess: () => setWorkspaceSuccess(t('success.invoiceLocked')) })}>{t('slice2.actions.lock')}</Button>
          <Button disabled={!selectedInvoiceId || mutationBusy} onClick={() => selectedInvoiceId && confirmAction(t('slice2.confirm.unlock')) && unlockInvoiceMutation.mutate({ id: selectedInvoiceId, payload: { reason: invoiceActionReason || undefined } }, { onSuccess: () => setWorkspaceSuccess(t('success.invoiceUnlocked')) })}>{t('slice2.actions.unlock')}</Button>
          <Button disabled={!selectedInvoiceId || mutationBusy} onClick={() => selectedInvoiceId && confirmAction(t('slice2.confirm.cancel')) && cancelInvoiceMutation.mutate({ id: selectedInvoiceId, payload: { reason: invoiceActionReason || undefined } }, { onSuccess: () => setWorkspaceSuccess(t('success.invoiceCanceled')) })}>{t('slice2.actions.cancel')}</Button>
          <Button disabled={!selectedInvoiceId || mutationBusy} onClick={() => selectedInvoiceId && confirmAction(t('slice2.confirm.reopen')) && reopenInvoiceMutation.mutate({ id: selectedInvoiceId, payload: { reason: invoiceActionReason || undefined } }, { onSuccess: () => setWorkspaceSuccess(t('success.invoiceReopened')) })}>{t('slice2.actions.reopen')}</Button>
          <Button disabled={!selectedInvoiceId || !waiveAmount || mutationBusy} onClick={() => selectedInvoiceId && confirmAction(t('slice2.confirm.waive')) && waiveInvoiceMutation.mutate({ id: selectedInvoiceId, payload: { amount: Number(waiveAmount), reason: invoiceActionReason || t('success.waiveDefaultReason') } }, { onSuccess: () => setWorkspaceSuccess(t('success.balanceWaived')) })}>{t('slice2.actions.waive')}</Button>
        </div>
        {selectedInvoice?.lifecycle ? (
          <p className='mt-3 text-xs text-text-secondary'>
            {t('slice2.lifecycleState')}: {selectedInvoice.lifecycle.isVoided ? t('slice2.stateVoided') : selectedInvoice.lifecycle.isLocked ? t('slice2.stateLocked') : t('slice2.stateNormal')}
          </p>
        ) : null}
      </section>
      ) : null}

      {activeTab === 'payments' ? (
      <div className='grid gap-6 lg:grid-cols-2'>
        <section className='rounded-2xl border border-border-light bg-surface-primary p-5'>
          <h2 className='mb-3 text-lg font-semibold text-text-primary'>{t('payments.title')}</h2>
          <p className='text-sm text-text-secondary'>{t('slice2.confirm.postPayment')}</p>
          <div className='mt-4 flex items-center gap-3'>
            <Button
              onClick={() => {
                setWorkspaceError('');
                setPaymentModalOpen(true);
              }}
            >
              {t('actions.postPayment')}
            </Button>
            {!isPaymentValid ? <p className='text-xs text-text-secondary'>{t('payments.invoiceId')} + {t('payments.amount')}</p> : null}
          </div>
        </section>

        <section className='rounded-2xl border border-border-light bg-surface-primary p-5'>
          <h2 className='mb-3 text-lg font-semibold text-text-primary'>{t('slice2.receiptTitle')}</h2>
          <div className='flex gap-3'>
            <Select label={t('slice2.paymentId')} value={receiptPaymentId} onChange={setReceiptPaymentId} options={[{ value: '', label: t('common.select') }, ...paymentOptions]} />
          </div>
          {receiptQuery.data ? <p className='mt-2 text-sm text-text-secondary'>{receiptQuery.data.receiptNumber} - {receiptQuery.data.amount}</p> : null}
        </section>
      </div>
      ) : null}

      {activeTab === 'dayClose' ? (
      <section className='rounded-2xl border border-border-light bg-surface-primary p-5'>
        <h2 className='mb-3 text-lg font-semibold text-text-primary'>{t('slice2.operationsTitle')}</h2>
        <div className='grid gap-3 md:grid-cols-3'>
          <Input type='number' placeholder={t('slice2.daysOverdueMin')} value={String(reminderFilters.daysOverdueMin)} onChange={(e) => setReminderFilters((p) => ({ ...p, daysOverdueMin: Number(e.target.value || 1) }))} />
          <DatePicker value={dayCloseDate} onChange={setDayCloseDate} />
          <Button disabled={recalculateOverdueMutation.isPending} onClick={() => recalculateOverdueMutation.mutate(today())}>{t('slice2.actions.recalculateOverdue')}</Button>
        </div>
        <div className='mt-3 grid gap-3 md:grid-cols-3'>
          <Input placeholder={t('slice3.cashierUserId')} value={closeDayCashierUserId} onChange={(e) => setCloseDayCashierUserId(e.target.value)} />
          <Button
            disabled={!closeDayAllowed}
            onClick={() =>
              confirmAction(t('slice3.confirm.closeDay')) &&
              closeDayMutation.mutate({ date: dayCloseDate, cashierUserId: closeDayCashierUserId || undefined })
            }
          >
            {t('slice3.actions.closeDay')}
          </Button>
        </div>
        <div className='mt-4 grid gap-4 lg:grid-cols-2'>
          <div>
            <h3 className='mb-2 text-sm font-semibold'>{t('slice2.remindersTitle')}</h3>
            {(remindersQuery.data?.data || []).map((row) => (
              <div key={row.invoiceId} className='mb-2 rounded border border-border-light px-3 py-2 text-xs'>
                <p>{row.invoiceNumber} - <StudentNameWithCode name={locale === 'ar' ? row.studentNameAr || row.studentName : row.studentName} code={row.studentCode} /></p>
                <p>{t('slice2.daysOverdueMin')}: {row.daysOverdue}</p>
              </div>
            ))}
          </div>
          <div>
            <h3 className='mb-2 text-sm font-semibold'>{t('slice2.dayCloseTitle')}</h3>
            <p className='text-xs text-text-secondary'>{t('slice2.netMovement')}: {dayCloseQuery.data?.netMovement ?? 0}</p>
            {(dayCloseQuery.data?.byMethod || []).map((row) => (
              <p className='text-xs text-text-secondary' key={row.method}>{row.method}: {row.count} / {row.total}</p>
            ))}
            <p className='mt-2 text-xs text-text-secondary'>{t('slice3.reversalsTotal')}: {dayCloseQuery.data?.reversalsTotal ?? 0}</p>
          </div>
        </div>
      </section>
      ) : null}

      {activeTab === 'adjustments' ? (
      <section className='rounded-2xl border border-border-light bg-surface-primary p-5'>
        <h2 className='mb-3 text-lg font-semibold text-text-primary'>{t('slice3.correctiveActionsTitle')}</h2>
        <div className='mb-4 rounded-xl border border-border-light bg-surface-tertiary p-4'>
          <p className='text-sm text-text-secondary'>{t('adjustments.title')}</p>
          <div className='mt-3 flex items-center gap-3'>
            <Button
              onClick={() => {
                setWorkspaceError('');
                setAdjustmentModalOpen(true);
              }}
            >
              {t('actions.createAdjustment')}
            </Button>
            {!isAdjustmentValid ? <p className='text-xs text-text-secondary'>{t('adjustments.invoiceId')} + {t('adjustments.amount')} + {t('adjustments.reason')}</p> : null}
          </div>
        </div>
        <div className='grid gap-4 lg:grid-cols-2'>
          <div className='space-y-2'>
            <h3 className='text-sm font-semibold'>{t('slice3.reverseTitle')}</h3>
            <Select disabled={Boolean(pendingReversal) || reversePaymentMutation.isPending} label={t('slice3.paymentId')} value={reverseForm.paymentId} onChange={(value) => setReverseForm((p) => ({ ...p, paymentId: value }))} options={[{ value: '', label: t('common.select') }, ...(pendingReversal && !paymentOptions.some((option) => option.value === pendingReversal.id) ? [{ value: pendingReversal.id, label: t('slice3.savedPayment') }] : []), ...paymentOptions]} />
            <Input disabled={Boolean(pendingReversal) || reversePaymentMutation.isPending} type='number' placeholder={t('slice3.reverseAmount')} value={reverseForm.amount} onChange={(e) => setReverseForm((p) => ({ ...p, amount: e.target.value }))} />
            <Input disabled={Boolean(pendingReversal) || reversePaymentMutation.isPending} placeholder={t('slice3.reason')} value={reverseForm.reason} onChange={(e) => setReverseForm((p) => ({ ...p, reason: e.target.value }))} />
            {pendingReversal && !reversePaymentMutation.isPending && <p role='status' className='text-sm text-text-secondary'>{t('slice3.reverseUncertain')}</p>}
            {reversalStorageError && <p role='alert' className='text-sm text-error-600'>{t('slice3.reverseStorageError')}</p>}
            <Button
              disabled={reversalStorageError || !reversalStorageKey || (!pendingReversal && !isReverseValid) || reversePaymentMutation.isPending}
              onClick={() => {
                if (!reversalStorageKey || (!pendingReversal && !confirmAction(t('slice3.confirm.reverse')))) return;
                const request = pendingReversal ?? {
                  id: reverseForm.paymentId,
                  payload: { amount: Number(reverseForm.amount), reason: reverseForm.reason, idempotencyKey: crypto.randomUUID() },
                };
                try {
                  sessionStorage.setItem(reversalStorageKey, JSON.stringify(request));
                } catch {
                  setReversalStorageError(true);
                  return;
                }
                setPendingReversal(request);
                reversePaymentMutation.mutate(request, {
                  onSuccess: () => {
                    try {
                      sessionStorage.removeItem(reversalStorageKey);
                      setPendingReversal(null);
                      setReverseForm({ paymentId: '', amount: '', reason: '' });
                    } catch { setReversalStorageError(true); }
                  },
                  onError: (error) => {
                    const status = (error as { response?: { status?: number } })?.response?.status;
                    if (status === 400 || status === 404 || status === 422) {
                      try { sessionStorage.removeItem(reversalStorageKey); setPendingReversal(null); }
                      catch { setReversalStorageError(true); }
                    }
                  },
                });
              }}
            >
              {pendingReversal ? t('slice3.retryReversal') : t('slice3.actions.reverse')}
            </Button>
          </div>
          <div className='space-y-2'>
            <h3 className='text-sm font-semibold'>{t('slice3.reallocateTitle')}</h3>
            <Select label={t('slice3.paymentId')} value={reallocateForm.paymentId} onChange={(value) => setReallocateForm((p) => ({ ...p, paymentId: value }))} options={[{ value: '', label: t('common.select') }, ...paymentOptions]} />
            <Input placeholder={t('slice3.allocationsCsv')} value={reallocateForm.allocationsCsv} onChange={(e) => setReallocateForm((p) => ({ ...p, allocationsCsv: e.target.value }))} />
            <Input placeholder={t('slice3.reason')} value={reallocateForm.reason} onChange={(e) => setReallocateForm((p) => ({ ...p, reason: e.target.value }))} />
            <Button
              disabled={!reallocateForm.paymentId || !reallocateForm.allocationsCsv || reallocatePaymentMutation.isPending}
              onClick={() =>
                confirmAction(t('slice3.confirm.reallocate')) &&
                reallocatePaymentMutation.mutate({
                  id: reallocateForm.paymentId,
                  payload: {
                    allocations: parseAllocationsCsv(reallocateForm.allocationsCsv),
                    reason: reallocateForm.reason || t('success.allocationCorrectionDefaultReason'),
                  },
                })
              }
            >
              {t('slice3.actions.reallocate')}
            </Button>
          </div>
        </div>
      </section>
      ) : null}

      {activeTab === 'dayClose' ? (
      <section className='rounded-2xl border border-border-light bg-surface-primary p-5'>
        <h2 className='mb-3 text-lg font-semibold text-text-primary'>{t('slice3.exceptionsTitle')}</h2>
        {(exceptionsQuery.data?.data || []).length ? (
          <div className='space-y-2'>
            {exceptionsQuery.data?.data.map((row) => (
              <div key={row.referenceId} className='rounded border border-border-light px-3 py-2 text-xs'>
                <p className='font-semibold'>{row.type} [{row.severity}]</p>
                <p>{row.message}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className='text-sm text-text-secondary'>{t('slice3.emptyExceptions')}</p>
        )}
      </section>
      ) : null}

      {activeTab === 'ledger' ? (
      <section className='rounded-2xl border border-border-light bg-surface-primary p-5'>
        <h2 className='mb-3 text-lg font-semibold text-text-primary'>{t('slice3.timelineTitle')}</h2>
        {timelineQuery.data?.timeline?.length ? (
          <div className='space-y-2'>
            {timelineQuery.data.timeline.slice(0, 20).map((event) => (
              <div key={`${event.eventType}-${event.eventDate}-${event.reference}`} className='rounded border border-border-light px-3 py-2 text-xs'>
                <p className='font-semibold'>{event.eventType}</p>
                <p>{event.eventDate}</p>
                <p>{event.amount}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className='text-sm text-text-secondary'>{t('slice3.emptyTimeline')}</p>
        )}
      </section>
      ) : null}

      {activeTab === 'ledger' ? (
      <section className='rounded-2xl border border-border-light bg-surface-primary p-5'>
        <h2 className='mb-3 text-lg font-semibold text-text-primary'>{t('ledger.title')}</h2>
        <div className='mb-3 flex gap-3'>
          <Input placeholder={t('ledger.studentId')} value={selectedLedgerStudentId} onChange={(e) => setSelectedLedgerStudentId(e.target.value)} />
        </div>
        <p className='mb-3 text-sm text-text-secondary'>{t('ledger.balance')}: {ledgerQuery.data?.balance || 0}</p>
      </section>
      ) : null}

      {activeTab === 'overview' && invoiceDetailsQuery.data ? (
        <section className='rounded-2xl border border-border-light bg-surface-primary p-5'>
          <h2 className='mb-3 text-lg font-semibold text-text-primary'>{t('invoices.detailsTitle')}</h2>
          <p className='text-sm text-text-secondary'>{invoiceDetailsQuery.data.invoiceNumber} - <StudentNameWithCode name={locale === 'ar' ? invoiceDetailsQuery.data.studentNameAr || invoiceDetailsQuery.data.studentName : invoiceDetailsQuery.data.studentName} code={invoiceDetailsQuery.data.studentCode} /></p>
          <p className='text-sm text-text-secondary'>
            {t('invoices.detailsSummary', {
              total: invoiceDetailsQuery.data.totalAmount,
              paid: invoiceDetailsQuery.data.paidAmount,
              balance: invoiceDetailsQuery.data.balanceAmount,
            })}
          </p>
        </section>
      ) : null}

      <Modal isOpen={isStructureModalOpen} onClose={() => setStructureModalOpen(false)} showCloseButton={false} className='max-w-4xl p-6'>
        <div className='mb-3 flex items-center justify-between'>
          <h3 className='text-lg font-semibold text-text-primary'>{t('structures.title')}</h3>
          <button type='button' onClick={() => setStructureModalOpen(false)} className='rounded-md px-2 py-1 text-lg font-bold text-error-dark hover:bg-error-dark/10'>
            ×
          </button>
        </div>
        <div className='grid gap-3 md:grid-cols-2'>
          <div>
            <Select
              label={t('structures.scope')}
              value={structureForm.scope}
              onChange={(value) => setStructureForm((prev) => ({ ...prev, scope: value }))}
              options={[
                { value: 'School', label: t('structures.scopeSchool') },
                { value: 'Grade', label: t('structures.scopeGrade') },
                { value: 'Class', label: t('structures.scopeClass') },
              ]}
            />
          </div>
          <div>
            <p className='mb-1 text-sm font-medium text-text-primary'>{t('structures.feeType')}</p>
            <Input value={structureForm.feeType} onChange={(e) => setStructureForm((p) => ({ ...p, feeType: e.target.value }))} />
          </div>
          <div>
            <p className='mb-1 text-sm font-medium text-text-primary'>{t('structures.titleField')}</p>
            <Input value={structureForm.title} onChange={(e) => setStructureForm((p) => ({ ...p, title: e.target.value }))} />
          </div>
          <div>
            <p className='mb-1 text-sm font-medium text-text-primary'>{t('structures.amount')}</p>
            <Input type='number' value={structureForm.amount} onChange={(e) => setStructureForm((p) => ({ ...p, amount: e.target.value }))} />
          </div>
          <div>
            <p className='mb-1 text-sm font-medium text-text-primary'>{t('structures.academicYearId')}</p>
            <Input value={structureForm.academicYearId} onChange={(e) => setStructureForm((p) => ({ ...p, academicYearId: e.target.value }))} />
          </div>
          <div>
            <p className='mb-1 text-sm font-medium text-text-primary'>{t('structures.gradeLevelId')}</p>
            <Input value={structureForm.gradeLevelId} onChange={(e) => setStructureForm((p) => ({ ...p, gradeLevelId: e.target.value }))} />
          </div>
          <div>
            <p className='mb-1 text-sm font-medium text-text-primary'>{t('structures.classId')}</p>
            <Input value={structureForm.classId} onChange={(e) => setStructureForm((p) => ({ ...p, classId: e.target.value }))} />
          </div>
        </div>
        {!isStructureValid ? <p className='mt-3 text-xs text-text-secondary'>{t('structures.feeType')} + {t('structures.titleField')} + {t('structures.amount')} + {t('structures.academicYearId')}</p> : null}
        <div className='mt-4 flex justify-end gap-2'>
          <Button variant='outline' onClick={() => setStructureModalOpen(false)}>{tCommon('actions.cancel')}</Button>
          <Button
            disabled={!isStructureValid || createStructureMutation.isPending}
            onClick={() =>
              createStructureMutation.mutate({
                scope: structureForm.scope as any,
                feeType: structureForm.feeType,
                title: structureForm.title,
                amount: structureAmount,
                installments: structureInstallments,
                academicYearId: structureForm.academicYearId || undefined,
                gradeLevelId: structureForm.gradeLevelId || undefined,
                classId: structureForm.classId || undefined,
              }, {
                onSuccess: () => setStructureModalOpen(false),
              })
            }
          >
            {t('actions.createStructure')}
          </Button>
        </div>
      </Modal>

      <Modal isOpen={isGenerateModalOpen} onClose={() => setGenerateModalOpen(false)} showCloseButton={false} className='max-w-3xl p-6'>
        <div className='mb-3 flex items-center justify-between'>
          <h3 className='text-lg font-semibold text-text-primary'>{t('invoices.generateTitle')}</h3>
          <button type='button' onClick={() => setGenerateModalOpen(false)} className='rounded-md px-2 py-1 text-lg font-bold text-error-dark hover:bg-error-dark/10'>
            &times;
          </button>
        </div>
        <div className='grid gap-3 md:grid-cols-2'>
          <div>
            <Select
              label={t('invoices.structureId')}
              value={generateForm.structureId}
              onChange={(value) => setGenerateForm((p) => ({ ...p, structureId: value, termIds: [], paymentOptionId: '' }))}
              options={[
                { value: '', label: t('common.optional') },
                ...((structuresQuery.data?.data || []).map((s: any) => ({ value: s.id, label: s.title })) as any[]),
              ]}
            />
          </div>
          <div>
            <Select
              label={t('invoices.paymentOption')}
              value={generateForm.paymentOptionId}
              onChange={(value) => setGenerateForm((p) => ({ ...p, paymentOptionId: value }))}
              options={[
                { value: '', label: availablePaymentOptions.length ? t('common.optional') : t('invoices.noPaymentPlan') },
                ...availablePaymentOptions.map((option) => ({ value: option.id || '', label: option.name })),
              ]}
              disabled={!availablePaymentOptions.length}
            />
          </div>
          <div>
            <p className='mb-1 text-sm font-medium text-text-primary'>{tAcademicYears('terms')}</p>
            <div className='max-h-40 space-y-2 overflow-auto rounded-xl border border-border-light bg-surface-primary p-3'>
              {academicTermsQuery.isLoading ? <p className='text-xs text-text-secondary'>{t('states.loadingMessage')}</p> : null}
              {selectedStructureTerms.length ? (
                selectedStructureTerms.map((term) => {
                  const checked = generateForm.termIds.includes(term.value);
                  return (
                    <label key={term.value} className='flex cursor-pointer items-center gap-2 text-sm text-text-primary'>
                      <input
                        type='checkbox'
                        checked={checked}
                        onChange={(event) => {
                          setGenerateForm((prev) => ({
                            ...prev,
                            termIds: event.target.checked
                              ? Array.from(new Set([...(prev.termIds || []), term.value]))
                              : (prev.termIds || []).filter((id) => id !== term.value),
                          }));
                        }}
                      />
                      <span>{term.label}</span>
                    </label>
                  );
                })
              ) : (
                <p className='text-xs text-text-secondary'>{t('states.empty')}</p>
              )}
            </div>
            <div className='mt-2 flex gap-2'>
              <Button type='button' variant='outline' onClick={() => setGenerateForm((prev) => ({ ...prev, termIds: [] }))} disabled={!generateForm.termIds.length}>
                {tCommon('actions.reset')}
              </Button>
            </div>
          </div>
          <div>
            <p className='mb-1 text-sm font-medium text-text-primary'>{t('invoices.classId')}</p>
            <Input
              value={generateForm.classId}
              onChange={(e) =>
                setGenerateForm((p) => ({
                  ...p,
                  classId: e.target.value,
                  termIds: [],
                }))
              }
            />
          </div>
          <div>
            <p className='mb-1 text-sm font-medium text-text-primary'>{t('invoices.gradeLevelId')}</p>
            <Input
              value={generateForm.gradeLevelId}
              onChange={(e) =>
                setGenerateForm((p) => ({
                  ...p,
                  gradeLevelId: e.target.value,
                  termIds: [],
                }))
              }
            />
          </div>
          <div>
            <p className='mb-1 text-sm font-medium text-text-primary'>{t('invoices.generateTitle')}</p>
            <DatePicker
              value={generateForm.dueDate}
              onChange={(value) => setGenerateForm((p) => ({ ...p, dueDate: value }))}
              disabled={Boolean(scheduledDueDate)}
            />
            {scheduledDueDate ? <p className='mt-1 text-xs text-text-secondary'>{t('invoices.scheduledDueDateHint')}</p> : null}
          </div>
          <div className='col-span-full mt-2 rounded-xl border border-border-light bg-surface-tertiary p-3'>
            <label className='flex cursor-pointer items-center gap-2 text-sm font-medium text-text-primary'>
              <input
                type='checkbox'
                className='h-4 w-4 rounded border-border-light text-primary focus:ring-primary'
                checked={generateForm.applySiblingDiscounts}
                onChange={(e) => setGenerateForm((p) => ({ ...p, applySiblingDiscounts: e.target.checked }))}
              />
              <span>{t('siblingPolicy.applyDuringGeneration')}</span>
            </label>
            <p className='mt-1 text-xs text-text-secondary ms-6'>
              {t('siblingPolicy.applyDuringGenerationHint')}
            </p>
          </div>
        </div>
        {!isGenerateValid ? <p className='mt-3 text-xs text-text-secondary'>{t('invoices.structureId')} + {t('invoices.classId')} / {t('invoices.gradeLevelId')} + {t('invoices.generateTitle')}</p> : null}
        <div className='mt-4 flex justify-end gap-2'>
          <Button variant='outline' onClick={() => setGenerateModalOpen(false)}>{tCommon('actions.cancel')}</Button>
          <Button
            disabled={!isGenerateValid || generateInvoicesMutation.isPending}
            onClick={() =>
              generateInvoicesMutation.mutate({
                structureId: generateForm.structureId || undefined,
                classId: generateForm.classId || undefined,
                gradeLevelId: generateForm.gradeLevelId || undefined,
                termIds: generateForm.termIds.length ? generateForm.termIds : undefined,
                paymentOptionId: generateForm.paymentOptionId || undefined,
                dueDate: generateForm.dueDate,
                applySiblingDiscounts: generateForm.applySiblingDiscounts,
              }, {
                onSuccess: () => setGenerateModalOpen(false),
              })
            }
          >
            {t('actions.generateInvoices')}
          </Button>
        </div>
      </Modal>

      <Modal isOpen={isPaymentModalOpen} onClose={() => setPaymentModalOpen(false)} showCloseButton={false} className='max-w-3xl p-6'>
        <div className='mb-3 flex items-center justify-between'>
          <h3 className='text-lg font-semibold text-text-primary'>{t('payments.title')}</h3>
          <button type='button' onClick={() => setPaymentModalOpen(false)} className='rounded-md px-2 py-1 text-lg font-bold text-error-dark hover:bg-error-dark/10'>
            &times;
          </button>
        </div>
        <div className='grid gap-3'>
          <div>
            <AsyncFilterCombobox
              label={t('payments.invoiceId')}
              value={paymentForm.invoiceId}
              valueLabel={getInvoiceLabel(paymentForm.invoiceId)}
              placeholder={t('common.select')}
              searchPlaceholder={t('invoices.searchPlaceholder')}
              onChange={(value) => {
                setWorkspaceError('');
                setPaymentForm((p) => ({ ...p, invoiceId: value }));
                if (value) {
                  setSelectedInvoiceId(value);
                }
              }}
              loadOptions={loadInvoiceOptions}
              minChars={0}
              debounceMs={0}
            />
          </div>
          <div>
            <p className='mb-1 text-sm font-medium text-text-primary'>{t('payments.amount')}</p>
            <Input type='number' value={paymentForm.amount} onChange={(e) => setPaymentForm((p) => ({ ...p, amount: e.target.value }))} />
          </div>
          <div>
            <Select label={t('payments.method')} value={paymentForm.method} onChange={(v) => setPaymentForm((p) => ({ ...p, method: v }))} options={[{ value: 'Cash', label: t('payments.methods.cash') }, { value: 'Card', label: t('payments.methods.card') }, { value: 'Online', label: t('payments.methods.online') }, { value: 'BankTransfer', label: t('payments.methods.bankTransfer') }]} />
          </div>
          <div>
            <p className='mb-1 text-sm font-medium text-text-primary'>{t('payments.referenceNo')}</p>
            <Input value={paymentForm.referenceNo} onChange={(e) => setPaymentForm((p) => ({ ...p, referenceNo: e.target.value }))} />
          </div>
          <div>
            <p className='mb-1 text-sm font-medium text-text-primary'>{t('payments.note')}</p>
            <Input value={paymentForm.note} onChange={(e) => setPaymentForm((p) => ({ ...p, note: e.target.value }))} />
          </div>
        </div>
        {paymentWriteBlockedReason ? <p className='mt-3 text-xs text-error-dark'>{paymentWriteBlockedReason}</p> : null}
        {!isPaymentValid ? <p className='mt-3 text-xs text-text-secondary'>{t('payments.invoiceId')} + {t('payments.amount')}</p> : null}
        <div className='mt-4 flex justify-end gap-2'>
          <Button variant='outline' onClick={() => setPaymentModalOpen(false)}>{tCommon('actions.cancel')}</Button>
          <Button
            disabled={!isPaymentValid || Boolean(paymentWriteBlockedReason) || postPaymentMutation.isPending}
            onClick={() =>
              (() => {
                const blockedReason = getWriteBlockedReason(paymentForm.invoiceId);
                if (blockedReason) {
                  setWorkspaceError(blockedReason);
                  return;
                }
                setWorkspaceError('');
                if (!confirmAction(t('slice2.confirm.postPayment'))) return;
                postPaymentMutation.mutate(
                  {
                    invoiceId: paymentForm.invoiceId,
                    studentId: getInvoiceStudentId(paymentForm.invoiceId) || paymentForm.studentId,
                    amount: paymentAmount,
                    method: paymentForm.method as any,
                    idempotencyKey: idempotencyKey(),
                    referenceNo: paymentForm.referenceNo || undefined,
                    note: paymentForm.note || undefined,
                  },
                  {
                    onSuccess: () => setPaymentModalOpen(false),
                    onError: (error) => setWorkspaceError(extractApiMessage(error) || tCommon('messages.error')),
                  },
                );
              })()
            }
          >
            {t('actions.postPayment')}
          </Button>
        </div>
      </Modal>

      <Modal isOpen={isAdjustmentModalOpen} onClose={() => setAdjustmentModalOpen(false)} showCloseButton={false} className='max-w-3xl p-6'>
        <div className='mb-3 flex items-center justify-between'>
          <h3 className='text-lg font-semibold text-text-primary'>{t('adjustments.title')}</h3>
          <button type='button' onClick={() => setAdjustmentModalOpen(false)} className='rounded-md px-2 py-1 text-lg font-bold text-error-dark hover:bg-error-dark/10'>
            &times;
          </button>
        </div>
        <div className='grid gap-3'>
          <div>
            <AsyncFilterCombobox
              label={t('adjustments.invoiceId')}
              value={adjustmentForm.invoiceId}
              valueLabel={getInvoiceLabel(adjustmentForm.invoiceId)}
              placeholder={t('common.select')}
              searchPlaceholder={t('invoices.searchPlaceholder')}
              onChange={(value) => {
                setWorkspaceError('');
                setAdjustmentForm((p) => ({ ...p, invoiceId: value }));
                if (value) {
                  setSelectedInvoiceId(value);
                }
              }}
              loadOptions={loadInvoiceOptions}
              minChars={0}
              debounceMs={0}
            />
          </div>
          <div>
            <Select label={t('adjustments.type')} value={adjustmentForm.type} onChange={(v) => setAdjustmentForm((p) => ({ ...p, type: v }))} options={[{ value: 'Credit', label: t('adjustments.types.credit') }, { value: 'Debit', label: t('adjustments.types.debit') }]} />
          </div>
          <div>
            <p className='mb-1 text-sm font-medium text-text-primary'>{t('adjustments.amount')}</p>
            <Input type='number' value={adjustmentForm.amount} onChange={(e) => setAdjustmentForm((p) => ({ ...p, amount: e.target.value }))} />
          </div>
          <div>
            <p className='mb-1 text-sm font-medium text-text-primary'>{t('adjustments.reason')}</p>
            <Input value={adjustmentForm.reason} onChange={(e) => setAdjustmentForm((p) => ({ ...p, reason: e.target.value }))} />
          </div>
          <div>
            <p className='mb-1 text-sm font-medium text-text-primary'>{t('invoices.generateTitle')}</p>
            <DatePicker value={adjustmentForm.effectiveDate} onChange={(value) => setAdjustmentForm((p) => ({ ...p, effectiveDate: value }))} />
          </div>
        </div>
        {adjustmentWriteBlockedReason ? <p className='mt-3 text-xs text-error-dark'>{adjustmentWriteBlockedReason}</p> : null}
        {!isAdjustmentValid ? <p className='mt-3 text-xs text-text-secondary'>{t('adjustments.invoiceId')} + {t('adjustments.amount')} + {t('adjustments.reason')}</p> : null}
        <div className='mt-4 flex justify-end gap-2'>
          <Button variant='outline' onClick={() => setAdjustmentModalOpen(false)}>{tCommon('actions.cancel')}</Button>
          <Button
            disabled={!isAdjustmentValid || Boolean(adjustmentWriteBlockedReason) || createAdjustmentMutation.isPending}
            onClick={() =>
              (() => {
                const blockedReason = getWriteBlockedReason(adjustmentForm.invoiceId);
                if (blockedReason) {
                  setWorkspaceError(blockedReason);
                  return;
                }
                setWorkspaceError('');
                if (!confirmAction(t('slice2.confirm.adjustment'))) return;
                createAdjustmentMutation.mutate(
                  {
                    invoiceId: adjustmentForm.invoiceId,
                    studentId: getInvoiceStudentId(adjustmentForm.invoiceId) || adjustmentForm.studentId,
                    type: adjustmentForm.type as any,
                    amount: adjustmentAmount,
                    reason: adjustmentForm.reason,
                    effectiveDate: adjustmentForm.effectiveDate,
                  },
                  {
                    onSuccess: () => setAdjustmentModalOpen(false),
                    onError: (error) => setWorkspaceError(extractApiMessage(error) || tCommon('messages.error')),
                  },
                );
              })()
            }
          >
            {t('actions.createAdjustment')}
          </Button>
        </div>
      </Modal>

      <SiblingDiscountPreviewModal
        open={siblingPreviewModalOpen}
        onClose={() => setSiblingPreviewModalOpen(false)}
        structureOptions={(structuresQuery.data?.data || []).map((s: any) => ({ value: s.id, label: s.title }))}
      />
    </div>
  );
}
