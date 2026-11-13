"use client";

import React, { useState } from "react";
import { useTranslations } from "next-intl";
import { format } from "date-fns";
import { Search, BookOpen, Clock, CheckCircle, AlertTriangle } from "lucide-react";
import { useBookList, useMyBorrowings } from "@/lib/api/hooks/use-library";
import { AvailabilityBadge, BorrowStatusBadge } from "./BorrowStatusBadge";
import type { QueryBooksDto, BookEntity, BorrowRecordEntity } from "@/types/library";

type Tab = "browse" | "myBorrowings";

interface StudentLibraryViewProps {
  locale: string;
}

export function StudentLibraryView({ locale }: StudentLibraryViewProps) {
  const t = useTranslations("library");
  const isAr = locale === "ar";
  const [activeTab, setActiveTab] = useState<Tab>("browse");
  const [bookFilters, setBookFilters] = useState<QueryBooksDto>({ page: 1, limit: 12 });
  const [search, setSearch] = useState("");

  const { data: booksData, isLoading: booksLoading } = useBookList({
    ...bookFilters,
    search: search || undefined,
  });
  const { data: myBorrowings, isLoading: borrowingsLoading } = useMyBorrowings();

  const booksPayload = (booksData as any)?.data ?? booksData;
  const borrowingsPayload = (myBorrowings as any)?.data ?? myBorrowings;

  const books: BookEntity[] = Array.isArray(booksPayload?.data) ? booksPayload.data : [];
  const totalPages = booksPayload?.totalPages ?? booksPayload?.meta?.totalPages ?? 1;
  const borrowingsList: BorrowRecordEntity[] = Array.isArray(borrowingsPayload) ? borrowingsPayload : [];
  const activeBorrowings = borrowingsList.filter((r) => r.status !== "returned");

  return (
    <div className="space-y-5">
      {/* Tab bar */}
      <div className="flex items-center gap-1 rounded-xl border border-border-light bg-surface-secondary p-1 w-fit">
        <TabBtn active={activeTab === "browse"} onClick={() => setActiveTab("browse")}>
          <BookOpen className="h-3.5 w-3.5" />
          {t("student.browse")}
        </TabBtn>
        <TabBtn active={activeTab === "myBorrowings"} onClick={() => setActiveTab("myBorrowings")}>
          <Clock className="h-3.5 w-3.5" />
          {t("student.myBorrowings")}
          {activeBorrowings.length > 0 && (
            <span className="ms-1 flex h-5 w-5 items-center justify-center rounded-full bg-brand-500 text-[10px] font-bold text-white">
              {activeBorrowings.length}
            </span>
          )}
        </TabBtn>
      </div>

      {/* ── Browse tab ─────────────────────────────────────────────────── */}
      {activeTab === "browse" && (
        <div className="space-y-5">
          {/* Search */}
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setBookFilters((p) => ({ ...p, page: 1 })); }}
              placeholder={t("filters.searchBooks")}
              className="w-full rounded-xl border border-border-light bg-surface-elevated py-2.5 ps-9 pe-4 text-sm placeholder:text-text-muted focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          {booksLoading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {[...Array(8)].map((_, i) => (
                <div key={i} className="h-40 animate-pulse rounded-2xl bg-surface-tertiary" />
              ))}
            </div>
          ) : books.length === 0 ? (
            <EmptyState icon={<BookOpen className="h-7 w-7 text-text-muted" />} message={t("empty.noBooks")} />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {books.map((book) => {
                const title = isAr && book.titleAr ? book.titleAr : book.title;
                const author = isAr && book.authorAr ? book.authorAr : book.author;
                return (
                  <div
                    key={book.id}
                    className="flex flex-col gap-3 rounded-2xl border border-border-light bg-surface-elevated p-4 shadow-theme-xs transition-all hover:shadow-theme-md"
                  >
                    {/* Book icon */}
                    <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${book.available ? "bg-success-500/10" : "bg-warning-500/10"}`}>
                      <BookOpen className={`h-6 w-6 ${book.available ? "text-success-500" : "text-warning-500"}`} />
                    </div>
                    {/* Info */}
                    <div className="flex-1">
                      <h4 className="line-clamp-2 text-sm font-semibold text-text-primary leading-snug">{title}</h4>
                      {author && <p className="mt-1 text-xs text-text-muted">{author}</p>}
                      <p className="mt-1 font-mono text-[10px] text-text-muted">{book.isbn}</p>
                    </div>
                    <AvailabilityBadge available={book.available} />
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2">
              <button
                onClick={() => setBookFilters((p) => ({ ...p, page: Math.max(1, (p.page ?? 1) - 1) }))}
                disabled={(bookFilters.page ?? 1) <= 1}
                className="rounded-lg border border-border-light px-3 py-1.5 text-sm text-text-secondary hover:bg-surface-secondary disabled:opacity-40"
              >
                {t("pagination.previous")}
              </button>
              <span className="text-sm text-text-muted">{bookFilters.page} / {totalPages}</span>
              <button
                onClick={() => setBookFilters((p) => ({ ...p, page: Math.min(totalPages, (p.page ?? 1) + 1) }))}
                disabled={(bookFilters.page ?? 1) >= totalPages}
                className="rounded-lg border border-border-light px-3 py-1.5 text-sm text-text-secondary hover:bg-surface-secondary disabled:opacity-40"
              >
                {t("pagination.next")}
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── My Borrowings tab ──────────────────────────────────────────── */}
      {activeTab === "myBorrowings" && (
        <div className="space-y-3">
          {borrowingsLoading ? (
            <div className="space-y-3">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-20 animate-pulse rounded-xl bg-surface-tertiary" />
              ))}
            </div>
          ) : borrowingsList.length === 0 ? (
            <EmptyState icon={<Clock className="h-7 w-7 text-text-muted" />} message={t("empty.noBorrowings")} />
          ) : (
            borrowingsList.map((record) => {
              const title = isAr && record.book?.titleAr ? record.book.titleAr : record.book?.title;
              const author = isAr && record.book?.authorAr ? record.book.authorAr : record.book?.author;
              return (
                <div
                  key={record.id}
                  className={`flex items-center gap-4 rounded-xl border bg-surface-elevated p-4 ${
                    record.status === "overdue" ? "border-error-500/30" : "border-border-light"
                  }`}
                >
                  <div className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl ${
                    record.status === "overdue" ? "bg-error-500/10" : record.status === "returned" ? "bg-success-500/10" : "bg-brand-500/10"
                  }`}>
                    {record.status === "returned"
                      ? <CheckCircle className="h-5 w-5 text-success-500" />
                      : record.status === "overdue"
                      ? <AlertTriangle className="h-5 w-5 text-error-500" />
                      : <BookOpen className="h-5 w-5 text-brand-500" />
                    }
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-text-primary">{title ?? "—"}</p>
                    <p className="text-xs text-text-muted">{author}</p>
                    <div className="mt-1 flex flex-wrap gap-2 text-xs text-text-muted">
                      {record.expectedReturnDate && (
                        <span>{t("columns.due")}: {format(new Date(record.expectedReturnDate), "MMM d, yyyy")}</span>
                      )}
                      {record.renewCount > 0 && (
                        <span className="text-brand-500">↺ ×{record.renewCount}</span>
                      )}
                      {record.status === "overdue" && record.fineAmount && (
                        <span className="font-semibold text-error-600">
                          {t("columns.fine")}: {record.fineAmount.toFixed(2)}
                        </span>
                      )}
                    </div>
                  </div>

                  <BorrowStatusBadge status={record.status} />
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

function TabBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
        active ? "bg-surface-elevated text-text-primary shadow-sm" : "text-text-muted hover:text-text-secondary"
      }`}
    >
      {children}
    </button>
  );
}

function EmptyState({ icon, message }: { icon: React.ReactNode; message: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border-light py-16">
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-surface-secondary">{icon}</div>
      <p className="text-sm font-medium text-text-secondary">{message}</p>
    </div>
  );
}
