'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { ArrowRight, Check, Pencil, Plus, RotateCcw, Trash2, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import NativeSelect from '@/components/ui/native-select';
import { Modal } from '@/components/ui/modal';
import { ConfirmModal } from '@/components/common/ConfirmModal';
import { financeOperationsApi } from '@/lib/api/finance-operations';
import type { PayrollRun, PayrollRunItem, SalaryStructure } from '@/types/finance-operations';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  StatCard,
  StatusBadge,
  apiErrorMessage,
  tableWrapClass,
  tdClass,
  thClass,
  toNumber,
  useMoney,
  useNumberFormat,
  useStatusLabel,
} from './shared';

const STRUCTURES_KEY = 'finance-salary-structures';
const RUNS_KEY = 'finance-payroll-runs';

type DraftLine = { label: string; amount: string };

function runState(status: string): 'draft' | 'approved' | 'paid' | 'reversed' {
  const normalized = status?.toUpperCase() ?? '';
  if (normalized === 'REVERSED') return 'reversed';
  if (normalized === 'PAID') return 'paid';
  if (normalized === 'APPROVED') return 'approved';
  return 'draft';
}

export default function PayrollPage() {
  const t = useTranslations('financeOperations.payroll');
  const [tab, setTab] = useState<'structures' | 'runs'>('runs');
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <PageHeader title={t('title')} subtitle={t('subtitle')} />
      <div className="flex flex-wrap gap-2" role="tablist" aria-label={t('title')}>
        {(['runs', 'structures'] as const).map((key) => (
          <Button
            key={key}
            role="tab"
            aria-selected={tab === key}
            variant={tab === key ? 'primary' : 'outline'}
            onClick={() => { setTab(key); setSelectedRunId(null); }}
          >
            {t(`tabs.${key}`)}
          </Button>
        ))}
      </div>
      {tab === 'structures' ? (
        <StructuresTab />
      ) : selectedRunId ? (
        <RunDetail runId={selectedRunId} onBack={() => setSelectedRunId(null)} />
      ) : (
        <RunsTab onOpenRun={setSelectedRunId} />
      )}
    </div>
  );
}

/* ---------------- Salary structures ---------------- */

function StructuresTab() {
  const t = useTranslations('financeOperations.payroll');
  const tc = useTranslations('financeOperations.common');
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<SalaryStructure | 'new' | null>(null);

  const structuresQuery = useQuery({
    queryKey: [STRUCTURES_KEY],
    queryFn: () => financeOperationsApi.listSalaryStructures().then((r) => r.data.items ?? []),
  });
  const items = useMemo(() => structuresQuery.data ?? [], [structuresQuery.data]);
  const money = useMoney(items.find((i) => i.currency)?.currency);

  if (structuresQuery.isLoading) return <LoadingState />;
  if (structuresQuery.error)
    return <ErrorState error={structuresQuery.error} onRetry={() => structuresQuery.refetch()} />;

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setEditing('new')} startIcon={<Plus className="h-4 w-4" />}>
          {t('addStructure')}
        </Button>
      </div>
      {items.length === 0 ? (
        <EmptyState
          title={t('structuresEmptyTitle')}
          hint={t('structuresEmptyHint')}
          action={
            <Button onClick={() => setEditing('new')} startIcon={<Plus className="h-4 w-4" />}>
              {t('addStructure')}
            </Button>
          }
        />
      ) : (
        <div className={tableWrapClass}>
          <table className="w-full min-w-[760px]">
            <thead>
              <tr className="border-b border-border-light">
                <th className={thClass}>{t('employee')}</th>
                <th className={thClass}>{t('role')}</th>
                <th className={thClass}>{t('baseSalary')}</th>
                <th className={thClass}>{t('allowances')}</th>
                <th className={thClass}>{t('deductions')}</th>
                <th className={thClass}>{t('netMonthly')}</th>
                <th className={thClass}>{tc('status')}</th>
                <th className={thClass}>{tc('actions')}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((structure) => (
                <tr key={structure.id} className="border-b border-border-light last:border-0">
                  <td className={`${tdClass} font-medium`}>{structure.employeeName}</td>
                  <td className={`${tdClass} text-text-secondary`}>{structure.role}</td>
                  <td className={tdClass}>{money(structure.baseSalary, structure.currency)}</td>
                  <td className={tdClass}>{money(structure.allowances, structure.currency)}</td>
                  <td className={tdClass}>{money(structure.deductions, structure.currency)}</td>
                  <td className={`${tdClass} font-semibold`}>{money(structure.netMonthly, structure.currency)}</td>
                  <td className={tdClass}>
                    <StatusBadge
                      status={structure.isActive ? 'APPROVED' : 'RECORDED'}
                      label={structure.isActive ? t('active') : t('inactive')}
                    />
                  </td>
                  <td className={tdClass}>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setEditing(structure)}
                      startIcon={<Pencil className="h-4 w-4" />}
                    >
                      {tc('edit')}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing ? (
        <StructureModal
          structure={editing === 'new' ? null : editing}
          existingEmployeeIds={items.map((i) => i.employeeUserId)}
          onClose={() => setEditing(null)}
          onSaved={() => {
            queryClient.invalidateQueries({ queryKey: [STRUCTURES_KEY] });
            setEditing(null);
          }}
        />
      ) : null}
    </div>
  );
}

function LineEditor({
  title,
  lines,
  onChange,
  placeholder,
}: {
  title: string;
  lines: DraftLine[];
  onChange: (lines: DraftLine[]) => void;
  placeholder: string;
}) {
  const t = useTranslations('financeOperations.payroll');
  const tc = useTranslations('financeOperations.common');
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="form-label">{title}</span>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => onChange([...lines, { label: '', amount: '' }])}
          startIcon={<Plus className="h-4 w-4" />}
        >
          {t('addLine')}
        </Button>
      </div>
      {lines.map((line, index) => (
        <div key={index} className="flex gap-2">
          <Input
            value={line.label}
            placeholder={placeholder}
            aria-label={t('lineLabel')}
            onChange={(e) =>
              onChange(lines.map((l, i) => (i === index ? { ...l, label: e.target.value } : l)))
            }
          />
          <Input
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={line.amount}
            placeholder="0.00"
            aria-label={t('lineAmount')}
            className="w-36 shrink-0"
            onChange={(e) =>
              onChange(lines.map((l, i) => (i === index ? { ...l, amount: e.target.value } : l)))
            }
          />
          <Button
            size="icon"
            variant="ghost"
            aria-label={tc('delete')}
            onClick={() => onChange(lines.filter((_, i) => i !== index))}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ))}
    </div>
  );
}

function StructureModal({
  structure,
  existingEmployeeIds,
  onClose,
  onSaved,
}: {
  structure: SalaryStructure | null;
  existingEmployeeIds: string[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useTranslations('financeOperations.payroll');
  const tc = useTranslations('financeOperations.common');
  const [employeeUserId, setEmployeeUserId] = useState(structure?.employeeUserId ?? '');
  const [baseSalary, setBaseSalary] = useState(structure ? String(toNumber(structure.baseSalary)) : '');
  const [allowances, setAllowances] = useState<DraftLine[]>(
    (structure?.allowances ?? []).map((l) => ({ label: l.label, amount: String(toNumber(l.amount)) })),
  );
  const [deductions, setDeductions] = useState<DraftLine[]>(
    (structure?.deductions ?? []).map((l) => ({ label: l.label, amount: String(toNumber(l.amount)) })),
  );
  const [isActive, setIsActive] = useState(structure?.isActive ?? true);
  const [formError, setFormError] = useState('');

  const employeesQuery = useQuery({
    queryKey: ['finance-employees'],
    queryFn: () => financeOperationsApi.listEmployees().then((r) => r.data.items ?? []),
    enabled: !structure,
  });
  const availableEmployees = (employeesQuery.data ?? []).filter(
    (employee) => !existingEmployeeIds.includes(employee.userId),
  );

  const netPreview =
    (Number(baseSalary) || 0) +
    allowances.reduce((s, l) => s + (Number(l.amount) || 0), 0) -
    deductions.reduce((s, l) => s + (Number(l.amount) || 0), 0);
  const money = useMoney(structure?.currency);

  const saveMutation = useMutation({
    mutationFn: () =>
      financeOperationsApi.upsertSalaryStructure(employeeUserId, {
        baseSalary: Number(baseSalary),
        allowances: allowances
          .filter((l) => l.label.trim())
          .map((l) => ({ label: l.label.trim(), amount: Number(l.amount) || 0 })),
        deductions: deductions
          .filter((l) => l.label.trim())
          .map((l) => ({ label: l.label.trim(), amount: Number(l.amount) || 0 })),
        isActive,
      }),
    onSuccess: () => { toast.success(t('structureSaved')); onSaved(); },
    onError: (error) => setFormError(apiErrorMessage(error) ?? tc('errorTitle')),
  });

  const submit = () => {
    if (!employeeUserId) return setFormError(t('employee') + ': ' + tc('required'));
    if (!baseSalary || Number(baseSalary) < 0) return setFormError(tc('amountPositive'));
    setFormError('');
    saveMutation.mutate();
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={structure ? t('editStructure') : t('addStructure')}
      className="max-w-xl p-6"
    >
      <div className="space-y-4">
        {structure ? (
          <p className="text-sm text-text-secondary">
            {t('employee')}: <strong className="text-text-primary">{structure.employeeName}</strong>
            {structure.role ? ` · ${structure.role}` : ''}
          </p>
        ) : employeesQuery.isLoading ? (
          <LoadingState />
        ) : employeesQuery.error ? (
          <ErrorState error={employeesQuery.error} onRetry={() => employeesQuery.refetch()} />
        ) : (
          <label className="block space-y-1.5 text-sm">
            <span className="form-label">{t('employee')}</span>
            <NativeSelect
              value={employeeUserId}
              onChange={(e) => setEmployeeUserId(e.target.value)}
              autoFocus
            >
              <option value="">{t('selectEmployee')}</option>
              {availableEmployees.map((employee) => (
                <option key={employee.userId} value={employee.userId}>
                  {employee.name}{employee.role ? ` — ${employee.role}` : ''}
                </option>
              ))}
            </NativeSelect>
          </label>
        )}
        <label className="block space-y-1.5 text-sm">
          <span className="form-label">{t('baseSalary')}</span>
          <Input
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={baseSalary}
            onChange={(e) => setBaseSalary(e.target.value)}
            placeholder="0.00"
          />
        </label>
        <LineEditor
          title={t('allowances')}
          lines={allowances}
          onChange={setAllowances}
          placeholder={t('allowancePlaceholder')}
        />
        <LineEditor
          title={t('deductions')}
          lines={deductions}
          onChange={setDeductions}
          placeholder={t('deductionPlaceholder')}
        />
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-text-primary">
          <input
            type="checkbox"
            className="h-5 w-5 accent-[var(--color-primary)]"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
          />
          {t('active')}
        </label>
        <div className="flex items-center justify-between rounded-xl bg-surface-tertiary px-4 py-3 text-sm">
          <span className="text-text-secondary">{t('netMonthly')}</span>
          <strong className="text-text-primary">{money(netPreview)}</strong>
        </div>
        {formError ? <p className="text-sm font-medium text-error-600">{formError}</p> : null}
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="outline" onClick={onClose} disabled={saveMutation.isPending}>
            {tc('cancel')}
          </Button>
          <Button onClick={submit} isLoading={saveMutation.isPending}>
            {tc('save')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/* ---------------- Payroll runs ---------------- */

function RunsTab({ onOpenRun }: { onOpenRun: (id: string) => void }) {
  const t = useTranslations('financeOperations.payroll');
  const tc = useTranslations('financeOperations.common');
  const queryClient = useQueryClient();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const months = t.raw('months') as string[];
  const statusLabel = useStatusLabel('payroll');
  const formatNumber = useNumberFormat();

  const runsQuery = useQuery({
    queryKey: [RUNS_KEY],
    queryFn: () => financeOperationsApi.listPayrollRuns().then((r) => r.data.items ?? []),
  });
  const items = useMemo(() => runsQuery.data ?? [], [runsQuery.data]);
  const money = useMoney(items.find((i) => i.currency)?.currency);

  const [confirmRegenerate, setConfirmRegenerate] = useState(false);
  const generateMutation = useMutation({
    mutationFn: (confirm: boolean) =>
      financeOperationsApi.generatePayrollRun({ year, month, confirmRegenerate: confirm }),
    onSuccess: (response) => {
      toast.success(t('runGenerated'));
      setConfirmRegenerate(false);
      queryClient.invalidateQueries({ queryKey: [RUNS_KEY] });
      if (response.data?.id) onOpenRun(response.data.id);
    },
    onError: (error) => {
      const message = apiErrorMessage(error);
      if (message?.includes('تعديل يدوي')) {
        setConfirmRegenerate(true);
        return;
      }
      toast.error(message ?? tc('errorTitle'));
    },
  });

  return (
    <div className="space-y-4">
      <section className="flex flex-wrap items-end gap-4 rounded-2xl border border-border-light bg-surface-primary p-5">
        <label className="space-y-1.5 text-sm">
          <span className="form-label">{t('month')}</span>
          <NativeSelect value={month} onChange={(e) => setMonth(Number(e.target.value))} className="min-w-36">
            {months.map((label, index) => (
              <option key={label} value={index + 1}>{label}</option>
            ))}
          </NativeSelect>
        </label>
        <label className="space-y-1.5 text-sm">
          <span className="form-label">{t('year')}</span>
          <Input
            type="number"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="w-28"
          />
        </label>
        <Button
          onClick={() => generateMutation.mutate(false)}
          isLoading={generateMutation.isPending}
          startIcon={<Plus className="h-4 w-4" />}
        >
          {t('generate')}
        </Button>
        <p className="w-full text-sm text-text-secondary">{t('generateHint')}</p>
      </section>
      <ConfirmModal
        isOpen={confirmRegenerate}
        onClose={() => setConfirmRegenerate(false)}
        onConfirm={() => generateMutation.mutate(true)}
        title={t('regenerateConfirmTitle')}
        message={t('regenerateConfirmMessage')}
        confirmText={t('generate')}
        cancelText={tc('cancel')}
        variant="info"
        isLoading={generateMutation.isPending}
      />

      {runsQuery.isLoading ? (
        <LoadingState />
      ) : runsQuery.error ? (
        <ErrorState error={runsQuery.error} onRetry={() => runsQuery.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState title={t('runsEmptyTitle')} hint={t('runsEmptyHint')} />
      ) : (
        <div className={tableWrapClass}>
          <table className="w-full min-w-[640px]">
            <thead>
              <tr className="border-b border-border-light">
                <th className={thClass}>{t('month')}</th>
                <th className={thClass}>{t('employeesCount')}</th>
                <th className={thClass}>{t('totalNet')}</th>
                <th className={thClass}>{tc('status')}</th>
                <th className={thClass}>{tc('actions')}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((run) => (
                <tr key={run.id} className="border-b border-border-light last:border-0">
                  <td className={`${tdClass} font-medium`}>
                    {months[run.month - 1] ?? run.month} {formatNumber(run.year)}
                  </td>
                  <td className={tdClass}>{run.items ? formatNumber(run.items.length) : '—'}</td>
                  <td className={`${tdClass} font-semibold`}>{money(run.totalNet, run.currency)}</td>
                  <td className={tdClass}>
                    <StatusBadge status={run.status} label={statusLabel(run.status)} />
                  </td>
                  <td className={tdClass}>
                    <Button size="sm" variant="outline" onClick={() => onOpenRun(run.id)}>
                      {t('openRun')}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function RunDetail({ runId, onBack }: { runId: string; onBack: () => void }) {
  const t = useTranslations('financeOperations.payroll');
  const tc = useTranslations('financeOperations.common');
  const queryClient = useQueryClient();
  const statusLabel = useStatusLabel('payroll');
  const formatNumber = useNumberFormat();
  const months = t.raw('months') as string[];
  const [editingItem, setEditingItem] = useState<PayrollRunItem | null>(null);
  const [confirm, setConfirm] = useState<'approve' | 'pay' | null>(null);
  const [reverseOpen, setReverseOpen] = useState(false);
  const [reverseReason, setReverseReason] = useState('');

  const runQuery = useQuery({
    queryKey: [RUNS_KEY, runId],
    queryFn: () => financeOperationsApi.getPayrollRun(runId).then((r) => r.data),
  });
  const run: PayrollRun | undefined = runQuery.data;
  const money = useMoney(run?.currency);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: [RUNS_KEY] });
  };
  const onError = (error: unknown) => toast.error(apiErrorMessage(error) ?? tc('errorTitle'));
  const approveMutation = useMutation({
    mutationFn: () => financeOperationsApi.approvePayrollRun(runId),
    onSuccess: () => { toast.success(t('runApproved')); setConfirm(null); invalidate(); },
    onError,
  });
  const payMutation = useMutation({
    mutationFn: () => financeOperationsApi.payPayrollRun(runId),
    onSuccess: () => { toast.success(t('runPaid')); setConfirm(null); invalidate(); },
    onError,
  });
  const reverseMutation = useMutation({
    mutationFn: () => financeOperationsApi.reversePayrollRun(runId, reverseReason.trim()),
    onSuccess: () => {
      toast.success(t('runReversed'));
      setReverseOpen(false);
      setReverseReason('');
      invalidate();
    },
    onError,
  });

  if (runQuery.isLoading) return <LoadingState />;
  if (runQuery.error) return <ErrorState error={runQuery.error} onRetry={() => runQuery.refetch()} />;
  if (!run) return <EmptyState title={t('runsEmptyTitle')} hint={t('runsEmptyHint')} />;

  const state = runState(run.status);
  const runItems = run.items ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={onBack} startIcon={<ArrowRight className="h-4 w-4 rtl:rotate-0 ltr:rotate-180" />}>
            {t('backToRuns')}
          </Button>
          <h2 className="text-xl font-bold text-text-primary">
            {months[run.month - 1] ?? run.month} {formatNumber(run.year)}
          </h2>
          <StatusBadge status={run.status} label={statusLabel(run.status)} />
        </div>
        <div className="flex flex-wrap gap-2">
          {state === 'draft' ? (
            <Button onClick={() => setConfirm('approve')} startIcon={<Check className="h-4 w-4" />}>
              {t('approveRun')}
            </Button>
          ) : null}
          {state === 'approved' ? (
            <Button onClick={() => setConfirm('pay')} startIcon={<Wallet className="h-4 w-4" />}>
              {t('payRun')}
            </Button>
          ) : null}
          {state === 'approved' || state === 'paid' ? (
            <Button
              variant="outline"
              onClick={() => setReverseOpen(true)}
              startIcon={<RotateCcw className="h-4 w-4" />}
            >
              {t('reverseRun')}
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t('grossPay')} value={money(run.grossTotal ?? 0)} />
        <StatCard label={t('totalNet')} value={money(run.totalNet)} />
        <StatCard
          label={t('excessDeduction')}
          value={money(run.excessDeductionTotal ?? 0)}
          tone={toNumber(run.excessDeductionTotal) > 0 ? 'warning' : undefined}
        />
        <StatCard label={t('employeesCount')} value={formatNumber(runItems.length)} />
      </div>
      {toNumber(run.excessDeductionTotal) > 0 ? (
        <p className="text-sm font-medium text-warning-700 dark:text-warning-400">
          {t('excessDeductionHint')}
        </p>
      ) : null}
      {run.reversalReason ? (
        <p className="text-sm text-text-secondary">
          {tc('reason')}: {run.reversalReason}
        </p>
      ) : null}

      {runItems.length === 0 ? (
        <EmptyState title={t('runsEmptyTitle')} hint={t('runsEmptyHint')} />
      ) : (
        <div className={tableWrapClass}>
          <table className="w-full min-w-[820px]">
            <thead>
              <tr className="border-b border-border-light">
                <th className={thClass}>{t('employee')}</th>
                <th className={thClass}>{t('baseSalary')}</th>
                <th className={thClass}>{t('allowances')}</th>
                <th className={thClass}>{t('deductions')}</th>
                <th className={thClass}>{t('absenceDeduction')}</th>
                <th className={thClass}>{t('grossPay')}</th>
                <th className={thClass}>{t('excessDeduction')}</th>
                <th className={thClass}>{t('netPay')}</th>
                {state === 'draft' ? <th className={thClass}>{tc('actions')}</th> : null}
              </tr>
            </thead>
            <tbody>
              {runItems.map((item) => (
                <tr key={item.id} className="border-b border-border-light last:border-0">
                  <td className={`${tdClass} font-medium`}>
                    {item.employeeName}
                    {item.manuallyEdited ? (
                      <span className="mt-1 block text-xs font-normal text-text-secondary">
                        {t('manuallyEdited')}
                      </span>
                    ) : null}
                  </td>
                  <td className={tdClass}>{money(item.baseSalary)}</td>
                  <td className={tdClass}>{money(item.allowances)}</td>
                  <td className={tdClass}>{money(item.deductions)}</td>
                  <td className={tdClass}>{money(item.absenceDeduction)}</td>
                  <td className={tdClass}>{money(item.grossPay ?? 0)}</td>
                  <td className={tdClass}>{money(item.excessDeduction ?? 0)}</td>
                  <td className={`${tdClass} font-semibold`}>{money(item.netPay)}</td>
                  {state === 'draft' ? (
                    <td className={tdClass}>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setEditingItem(item)}
                        startIcon={<Pencil className="h-4 w-4" />}
                      >
                        {tc('edit')}
                      </Button>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editingItem ? (
        <EditRunItemModal
          runId={runId}
          item={editingItem}
          onClose={() => setEditingItem(null)}
          onSaved={() => { invalidate(); setEditingItem(null); }}
        />
      ) : null}
      <Modal
        isOpen={reverseOpen}
        onClose={() => setReverseOpen(false)}
        title={t('reverseConfirmTitle')}
        className="max-w-lg p-6"
      >
        <div className="space-y-4">
          <p className="text-sm text-text-secondary">{t('reverseConfirmMessage')}</p>
          <label className="block space-y-1.5 text-sm">
            <span className="form-label">{tc('reason')}</span>
            <Input value={reverseReason} onChange={(e) => setReverseReason(e.target.value)} autoFocus />
          </label>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setReverseOpen(false)} disabled={reverseMutation.isPending}>
              {tc('cancel')}
            </Button>
            <Button
              onClick={() => reverseMutation.mutate()}
              isLoading={reverseMutation.isPending}
              disabled={reverseReason.trim().length < 3}
            >
              {t('reverseRun')}
            </Button>
          </div>
        </div>
      </Modal>
      <ConfirmModal
        isOpen={confirm !== null}
        onClose={() => setConfirm(null)}
        onConfirm={() => (confirm === 'approve' ? approveMutation.mutate() : payMutation.mutate())}
        title={confirm === 'approve' ? t('approveConfirmTitle') : t('payConfirmTitle')}
        message={confirm === 'approve' ? t('approveConfirmMessage') : t('payConfirmMessage')}
        confirmText={confirm === 'approve' ? t('approveRun') : t('payRun')}
        cancelText={tc('cancel')}
        variant="info"
        isLoading={approveMutation.isPending || payMutation.isPending}
      />
    </div>
  );
}

function EditRunItemModal({
  runId,
  item,
  onClose,
  onSaved,
}: {
  runId: string;
  item: PayrollRunItem;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useTranslations('financeOperations.payroll');
  const tc = useTranslations('financeOperations.common');
  const [allowances, setAllowances] = useState(String(toNumber(item.allowances)));
  const [deductions, setDeductions] = useState(String(toNumber(item.deductions)));
  const [formError, setFormError] = useState('');

  const saveMutation = useMutation({
    mutationFn: () =>
      financeOperationsApi.updatePayrollRunItem(runId, item.id, {
        allowances: Number(allowances) || 0,
        deductions: Number(deductions) || 0,
      }),
    onSuccess: () => { toast.success(t('itemSaved')); onSaved(); },
    onError: (error) => setFormError(apiErrorMessage(error) ?? tc('errorTitle')),
  });

  return (
    <Modal isOpen onClose={onClose} title={t('editItem')} className="max-w-md p-6">
      <div className="space-y-4">
        <p className="text-sm text-text-secondary">
          {t('employee')}: <strong className="text-text-primary">{item.employeeName}</strong>
        </p>
        <label className="block space-y-1.5 text-sm">
          <span className="form-label">{t('allowances')}</span>
          <Input
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={allowances}
            onChange={(e) => setAllowances(e.target.value)}
            autoFocus
          />
        </label>
        <label className="block space-y-1.5 text-sm">
          <span className="form-label">{t('deductions')}</span>
          <Input
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={deductions}
            onChange={(e) => setDeductions(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && saveMutation.mutate()}
          />
        </label>
        {formError ? <p className="text-sm font-medium text-error-600">{formError}</p> : null}
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="outline" onClick={onClose} disabled={saveMutation.isPending}>
            {tc('cancel')}
          </Button>
          <Button onClick={() => saveMutation.mutate()} isLoading={saveMutation.isPending}>
            {tc('save')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
