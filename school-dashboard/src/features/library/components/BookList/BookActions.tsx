"use client";

import React, { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter, usePathname } from "next/navigation";
import { Pencil, Trash2, ToggleLeft, ToggleRight } from "lucide-react";
import { DataTableActionButton } from "@/components/ui/data-table/DataTableActionButton";
import { ConfirmModal } from "@/components/common/ConfirmModal";
import { useDeleteBook, useUpdateBookStatus } from "@/lib/api/hooks/use-library";
import type { BookEntity } from "@/types/library";

export function BookActions({ book }: { book: BookEntity }) {
  const t = useTranslations("library");
  const router = useRouter();
  const pathname = usePathname();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const deleteMutation = useDeleteBook();
  const statusMutation = useUpdateBookStatus(book.id);

  const editPath = `${pathname.replace(/\/[^/]*$/, "")}/${book.id}/edit`;

  return (
    <>
      <div className="flex items-center justify-center gap-1">
        {/* Toggle availability */}
        <DataTableActionButton
          icon={book.available
            ? <ToggleRight className="h-3.5 w-3.5" />
            : <ToggleLeft className="h-3.5 w-3.5" />
          }
          label={book.available ? t("actions.markUnavailable") : t("actions.markAvailable")}
          tone={book.available ? "warning" : "success"}
          onClick={() => statusMutation.mutate(!book.available)}
        />
        <DataTableActionButton
          icon={<Pencil className="h-3.5 w-3.5" />}
          label={t("actions.edit")}
          onClick={() => router.push(editPath)}
        />
        <DataTableActionButton
          icon={<Trash2 className="h-3.5 w-3.5" />}
          label={t("actions.delete")}
          tone="danger"
          onClick={() => setConfirmDelete(true)}
        />
      </div>

      <ConfirmModal
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() =>
          deleteMutation.mutate(book.id, { onSuccess: () => setConfirmDelete(false) })
        }
        title={t("confirm.deleteBookTitle")}
        message={t("confirm.deleteBook")}
        confirmText={t("actions.delete")}
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </>
  );
}
