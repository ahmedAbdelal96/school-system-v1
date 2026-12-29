"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import httpClient from "@/lib/api/http-client";
import { useMe } from "@/lib/api/hooks/use-auth";
import { SearchableCombobox } from "@/components/ui/searchable-combobox";
import Button from "@/components/ui/button/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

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
  createdAt: string;
  reversalOfTransactionId?: string | null;
  note?: string | null;
};
type Pending = {
  walletId: string;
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
    queryKey: ["school-wallet-movements", wallet.data?.id],
    queryFn: () =>
      httpClient
        .get<Movement[]>(`/wallet/${wallet.data!.id}/transactions`)
        .then((r) => r.data),
    enabled: !!wallet.data?.id,
  });
  const action = useMutation({
    mutationFn: (request: Pending) =>
      request.kind === "refund"
        ? httpClient.post(
            `/wallet/transactions/${request.transactionId}/refund`,
            { reason: request.reason, idempotencyKey: request.key },
          )
        : httpClient.post(`/wallet/${request.walletId}/${request.kind}`, {
            amount: request.amount,
            idempotencyKey: request.key,
            ...(request.kind === "top-up" ? { paymentMethod: "Cash" } : {}),
          }),
    onSuccess: async () => {
      if (storageKey) sessionStorage.removeItem(storageKey);
      setPending(null);
      setAmount("");
      setReason("");
      setRefundId(null);
      await queryClient.invalidateQueries({ queryKey: ["school-wallet"] });
      await queryClient.invalidateQueries({
        queryKey: ["school-wallet-movements"],
      });
    },
  });
  const submit = async (request: Omit<Pending, "key"> | Pending) => {
    if (busy.current || !storageKey) {
      if (!storageKey) setStorageError(true);
      return;
    }
    busy.current = true;
    const value =
      "key" in request ? request : { ...request, key: crypto.randomUUID() };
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
        setPending(null);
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
    !storageError &&
    !action.isPending;
  const reversed = new Set(
    (movements.data || [])
      .map((item) => item.reversalOfTransactionId)
      .filter(Boolean),
  );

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
      {pending && (
        <Card>
          <CardContent className="space-y-3 p-4">
            <p role="status">{t("pending")}</p>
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
            ) : !movements.data?.length ? (
              <p>{t("empty")}</p>
            ) : (
              movements.data.map((item) => (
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
                  {item.transactionType !== "Refund" &&
                    !reversed.has(item.id) && (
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
          </CardContent>
        </Card>
      )}
    </div>
  );
}
