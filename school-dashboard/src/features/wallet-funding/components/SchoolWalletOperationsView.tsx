"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import httpClient from "@/lib/api/http-client";
import { useMe } from "@/lib/api/hooks/use-auth";
import { SearchableCombobox } from "@/components/ui/searchable-combobox";
import Button from "@/components/ui/button/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from '@/i18n/navigation';

type Student = { id: string; name: string; code: string };
type Wallet = {
  id: string;
  balance: number;
  currency: string;
  isFrozen: boolean;
};
type Movement = {
  id: string;
  transactionType: "Credit" | "Debit" | "Refund";
  amount: number;
  currency: string;
  paymentMethod?: string | null;
  createdAt: string;
  reversalOfTransactionId?: string | null;
  note?: string | null;
  isReversed: boolean;
};
type Pending = {
  walletId: string;
  studentName?: string;
  studentCode?: string;
  currency?: string;
  displayAmount?: string | number;
  kind: "top-up" | "deduct" | "refund";
  amount?: number;
  transactionId?: string;
  reason?: string;
  key: string;
};

export function SchoolWalletOperationsView() {
  const t = useTranslations("walletFunding.operations");
  const queryClient = useQueryClient();
  const user = useMe().data?.user;
  const storageKey =
    user?.id && user.schoolId
      ? `school:cash-wallet:${user.schoolId}:${user.id}`
      : null;
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [student, setStudent] = useState<Student | null>(null);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [refundId, setRefundId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [type, setType] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [pending, setPending] = useState<Pending | null>(null);
  const [storageError, setStorageError] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    if (!storageKey) return;
    try {
      const saved = sessionStorage.getItem(storageKey);
      setPending(saved ? JSON.parse(saved) : null);
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [storageKey]);
  const serverPending = useQuery({
    queryKey: ['school-wallet-pending', user?.schoolId, user?.id],
    queryFn: () => httpClient.get<Pending[]>('/wallet/operation-requests/pending').then((r) => r.data),
    enabled: !!storageKey,
  });
  useEffect(() => {
    if (!pending && serverPending.data?.length) setPending(serverPending.data[0]);
  }, [serverPending.data, pending]);
  const students = useQuery({
    queryKey: ["school-wallet-search", debounced],
    queryFn: () =>
      httpClient
        .get<Student[]>("/wallet/students/search", { params: { q: debounced } })
        .then((r) => r.data),
    enabled: debounced.length >= 2,
  });
  const wallet = useQuery({
    queryKey: ["school-wallet", student?.id],
    queryFn: () =>
      httpClient
        .get<Wallet>(`/wallet/students/${student!.id}`)
        .then((r) => r.data),
    enabled: !!student,
  });
  const movements = useQuery({
    queryKey: ["school-wallet-movements", wallet.data?.id, page, type, dateFrom, dateTo],
    queryFn: () =>
      httpClient
        .get<{items: Movement[]; total: number; page: number; limit: number}>(`/wallet/${wallet.data!.id}/movements`, { params: { page, limit: 20, ...(type ? { type } : {}), ...(dateFrom ? { dateFrom } : {}), ...(dateTo ? { dateTo } : {}) } })
        .then((r) => r.data),
    enabled: !!wallet.data?.id,
  });
  const action = useMutation({
    mutationFn: async (request: Pending) => {
      const { walletId, kind, key, amount, transactionId, reason } = request;
      await httpClient.post('/wallet/operation-requests', { walletId, kind, key, ...(kind === 'refund' ? { transactionId, reason } : { amount }) });
      return httpClient.post(`/wallet/operation-requests/${request.key}/execute`);
    },
    onSuccess: async (_result, request) => {
      if (storageKey) sessionStorage.removeItem(storageKey);
      queryClient.setQueryData<Pending[]>(['school-wallet-pending', user?.schoolId, user?.id], (items) => (items || []).filter((item) => item.key !== request.key));
      setPending(null);
      setAmount("");
      setReason("");
      setRefundId(null);
      await queryClient.invalidateQueries({ queryKey: ["school-wallet"] });
      await queryClient.invalidateQueries({
        queryKey: ["school-wallet-movements"],
      });
      await queryClient.invalidateQueries({ queryKey: ['school-wallet-pending'] });
    },
  });
  const submit = async (request: Omit<Pending, "key"> | Pending) => {
    if (busy.current || !storageKey) {
      if (!storageKey) setStorageError(true);
      return;
    }
    busy.current = true;
    const value =
      "key" in request ? request : { ...request, key: crypto.randomUUID(), studentName: student?.name, studentCode: student?.code, currency: wallet.data?.currency, displayAmount: request.kind === 'refund' ? movements.data?.items.find((item) => item.id === request.transactionId)?.amount : request.amount };
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(value));
      setPending(value);
    } catch {
      setStorageError(true);
      busy.current = false;
      return;
    }
    try {
      await action.mutateAsync(value);
    } catch (error) {
      const status = (error as { response?: { status?: number } }).response
        ?.status;
      if (status && [400, 403, 404, 409, 422].includes(status)) {
        sessionStorage.removeItem(storageKey);
        queryClient.setQueryData<Pending[]>(['school-wallet-pending', user?.schoolId, user?.id], (items) => (items || []).filter((item) => item.key !== value.key));
        setPending(null);
        await queryClient.invalidateQueries({ queryKey: ['school-wallet-pending'] });
      }
    } finally {
      busy.current = false;
    }
  };
  const amountValue = Number(amount);
  const canSubmit =
    wallet.data &&
    Number.isFinite(amountValue) &&
    amountValue > 0 &&
    !pending &&
    !serverPending.isLoading && !serverPending.isError &&
    !storageError &&
    !action.isPending;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">{t("title")}</h1>
        <p className="mt-1 text-sm text-text-secondary">{t("description")}</p>
      </div>
      {storageError && (
        <p role="alert" className="text-sm text-text-secondary">
          {t("storageError")}
        </p>
      )}
      {serverPending.isError && <div role="alert" className="space-y-2"><p>{t('loadError')}</p><Button type="button" variant="outline" onClick={() => void serverPending.refetch()}>{t('retry')}</Button></div>}
      {pending && (
        <Card>
          <CardContent className="space-y-3 p-4">
            <p role="status">{t("pending")}</p>
            {pending.studentName && <p className="font-semibold">{pending.studentName} <bdi>{pending.studentCode}</bdi></p>}
            <p>{t(pending.kind === 'top-up' ? 'credit' : pending.kind === 'deduct' ? 'debit' : 'refunded')}{(pending.displayAmount ?? pending.amount) !== undefined && <> · <bdi>{pending.displayAmount ?? pending.amount} {pending.currency}</bdi></>}</p>
            {action.isError && <p role="alert" className="text-sm text-text-secondary">{t('actionError')}</p>}
            <Button
              type="button"
              isLoading={action.isPending}
              onClick={() => void submit(pending)}
            >
              {t("resume")}
            </Button>
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader>
          <CardTitle>{t("selectStudent")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <SearchableCombobox
            value={student?.id || ""}
            valueLabel={student?.name}
            options={(students.data || []).map((item) => ({
              value: item.id,
              label: item.name,
              description: item.code,
            }))}
            placeholder={t("selectStudent")}
            searchPlaceholder={t("search")}
            emptyText={t("noStudents")}
            loading={students.isFetching}
            searchValue={search}
            onSearchChange={setSearch}
            onChange={(id) => {
              const found = students.data?.find((item) => item.id === id);
              setStudent(found || null);
            }}
            disabled={!!pending}
          />
          {students.isError && (
            <div role="alert">
              <p>{t("loadError")}</p>
              <Button
                type="button"
                variant="outline"
                onClick={() => void students.refetch()}
              >
                {t("retry")}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
      {student && (
        <Card>
          <CardHeader>
            <CardTitle>
              {student.name} <bdi>{student.code}</bdi>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {wallet.isLoading ? (
              <p role="status">{t("loading")}</p>
            ) : wallet.isError ? (
              <div role="alert">
                <p>{t("loadError")}</p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void wallet.refetch()}
                >
                  {t("retry")}
                </Button>
              </div>
            ) : (
              wallet.data && (
                <>
                  <p className="text-lg font-bold">
                    {t("balance")}:{" "}
                    <bdi>
                      {wallet.data.balance.toFixed(2)} {wallet.data.currency}
                    </bdi>
                  </p>
                  <label
                    className="block text-sm font-medium"
                    htmlFor="wallet-operation-amount"
                  >
                    {t("amount")}
                  </label>
                  <input
                    id="wallet-operation-amount"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    className="h-11 w-full rounded-xl border border-border-light bg-surface-primary px-3 text-text-primary"
                  />
                  <div className="flex flex-wrap gap-3">
                    <Button
                      type="button"
                      disabled={!canSubmit}
                      onClick={() =>
                        void submit({
                          walletId: wallet.data!.id,
                          kind: "top-up",
                          amount: amountValue,
                        })
                      }
                    >
                      {t("cashTopUp")}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={!canSubmit || wallet.data.isFrozen}
                      onClick={() =>
                        void submit({
                          walletId: wallet.data!.id,
                          kind: "deduct",
                          amount: amountValue,
                        })
                      }
                    >
                      {t("deduct")}
                    </Button>
                  </div>
                  {action.isError && (
                    <p role="alert" className="text-sm text-text-secondary">
                      {t("actionError")}
                    </p>
                  )}
                </>
              )
            )}
          </CardContent>
        </Card>
      )}
      {student && wallet.data && (
        <Card>
          <CardHeader>
            <CardTitle>{t("movements")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-3 md:grid-cols-3">
              <label className="text-sm">{t('filterType')}<select aria-label={t('filterType')} value={type} onChange={(event) => { setType(event.target.value); setPage(1); }} className="mt-1 h-11 w-full rounded-xl border border-border-light bg-surface-primary px-3"><option value="">{t('allTypes')}</option><option value="Credit">{t('credit')}</option><option value="Debit">{t('debit')}</option><option value="Refund">{t('refunded')}</option></select></label>
              <label className="text-sm">{t('from')}<input aria-label={t('from')} type="date" value={dateFrom} onChange={(event) => { setDateFrom(event.target.value); setPage(1); }} className="mt-1 h-11 w-full rounded-xl border border-border-light bg-surface-primary px-3" /></label>
              <label className="text-sm">{t('to')}<input aria-label={t('to')} type="date" value={dateTo} onChange={(event) => { setDateTo(event.target.value); setPage(1); }} className="mt-1 h-11 w-full rounded-xl border border-border-light bg-surface-primary px-3" /></label>
            </div>
            {movements.isLoading ? (
              <p role="status">{t("loading")}</p>
            ) : movements.isError ? (
              <div role="alert">
                <p>{t("loadError")}</p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void movements.refetch()}
                >
                  {t("retry")}
                </Button>
              </div>
            ) : !movements.data?.items.length ? (
              <p>{t("empty")}</p>
            ) : (
              movements.data.items.map((item) => (
                <div
                  key={item.id}
                  className="space-y-2 rounded-xl border border-border-light p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      {t(
                        item.transactionType === "Credit"
                          ? "credit"
                          : item.transactionType === "Debit"
                            ? "debit"
                            : "refunded",
                      )}
                    </span>
                    <bdi>
                      {item.amount.toFixed(2)} {item.currency}
                    </bdi>
                  </div>
                  <p className="text-sm text-text-secondary">
                    {new Date(item.createdAt).toLocaleString()}
                  </p>
                  {(item.transactionType !== 'Credit' || item.paymentMethod === 'Cash') && <Link className="inline-flex min-h-11 items-center rounded-xl border border-border-light px-4 text-sm" href={`/admin/fees-finance/wallet/receipt/${item.id}`}>{t('viewReceipt')}</Link>}
                  {item.transactionType === "Credit" && item.paymentMethod === "Online" && !item.isReversed && (
                    <p className="text-sm text-text-secondary">{t("onlineRefundDeferred")}</p>
                  )}
                  {item.transactionType !== "Refund" && !(item.transactionType === "Credit" && item.paymentMethod === "Online") &&
                    !item.isReversed && (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={!!pending}
                        onClick={() => setRefundId(item.id)}
                      >
                        {t("refund")}
                      </Button>
                    )}
                  {refundId === item.id && (
                    <div className="space-y-2">
                      <label
                        className="block text-sm"
                        htmlFor={`reason-${item.id}`}
                      >
                        {t("reason")}
                      </label>
                      <input
                        id={`reason-${item.id}`}
                        value={reason}
                        onChange={(event) => setReason(event.target.value)}
                        className="h-11 w-full rounded-xl border border-border-light bg-surface-primary px-3 text-text-primary"
                      />
                      <Button
                        type="button"
                        disabled={reason.trim().length < 3 || !!pending}
                        onClick={() =>
                          void submit({
                            walletId: wallet.data!.id,
                            kind: "refund",
                            transactionId: item.id,
                            reason: reason.trim(),
                          })
                        }
                      >
                        {t("confirmRefund")}
                      </Button>
                    </div>
                  )}
                </div>
              ))
            )}
            {movements.data && movements.data.total > movements.data.limit && <div className="flex items-center justify-between"><Button type="button" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t('previous')}</Button><span>{t('page', { page })}</span><Button type="button" variant="outline" disabled={page * movements.data.limit >= movements.data.total} onClick={() => setPage(page + 1)}>{t('next')}</Button></div>}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
