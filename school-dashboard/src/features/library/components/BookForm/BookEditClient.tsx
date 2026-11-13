"use client";

import { useTranslations } from "next-intl";
import { useBook } from "@/lib/api/hooks/use-library";
import { BookForm } from "./BookForm";
import { BookEntity } from "@/types/library";

export function BookEditClient({ id, redirectPath }: { id: string; redirectPath?: string }) {
  const t = useTranslations("library");
  const { data: book, isLoading, isError } = useBook(id);
  const normalizedBook = ((book as any)?.data ?? book) as BookEntity | undefined;

  if (isLoading) {
    return (
      <div className="space-y-6">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="h-12 animate-pulse rounded-xl bg-surface-tertiary" />
        ))}
      </div>
    );
  }

  if (isError || !normalizedBook) {
    return (
      <div className="flex items-center justify-center py-16 text-text-muted">
        {t("errors.notFound")}
      </div>
    );
  }

  return <BookForm initialData={normalizedBook} redirectPath={redirectPath} />;
}
