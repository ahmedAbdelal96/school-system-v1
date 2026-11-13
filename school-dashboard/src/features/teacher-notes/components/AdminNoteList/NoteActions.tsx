"use client";

import React, { useState } from "react";
import { useTranslations } from "next-intl";
import { Pencil, Trash2 } from "lucide-react";
import { DataTableActionButton } from "@/components/ui/data-table/DataTableActionButton";
import { ConfirmModal } from "@/components/common/ConfirmModal";
import { useDeleteTeacherNote } from "@/lib/api/hooks/use-teacher-notes";
import { NoteForm } from "../NoteForm";
import type { TeacherNoteEntity } from "@/types/teacher-notes";

export function NoteActions({ note }: { note: TeacherNoteEntity }) {
  const t = useTranslations("teacherNotes");
  const [editOpen, setEditOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const deleteMutation = useDeleteTeacherNote();

  return (
    <>
      <div className="flex items-center justify-center gap-1">
        <DataTableActionButton
          icon={<Pencil className="h-3.5 w-3.5" />}
          label={t("actions.edit")}
          onClick={() => setEditOpen(true)}
        />
        <DataTableActionButton
          icon={<Trash2 className="h-3.5 w-3.5" />}
          label={t("actions.delete")}
          tone="danger"
          onClick={() => setConfirmOpen(true)}
        />
      </div>

      {/* Inline edit panel (rendered below — controlled by parent portal or modal) */}
      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg">
            <NoteForm
              initialData={note}
              onClose={() => setEditOpen(false)}
            />
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() =>
          deleteMutation.mutate(note.id, { onSuccess: () => setConfirmOpen(false) })
        }
        title={t("confirm.deleteTitle")}
        message={t("confirm.delete")}
        confirmText={t("actions.delete")}
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </>
  );
}
