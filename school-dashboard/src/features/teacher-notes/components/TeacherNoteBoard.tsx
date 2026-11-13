"use client";

import React, { useState } from "react";
import { useTranslations } from "next-intl";
import { Search, Plus, FileText } from "lucide-react";
import { useTeacherNoteList, useDeleteTeacherNote } from "@/lib/api/hooks/use-teacher-notes";
import { useMe } from "@/lib/api/hooks/use-auth";
import { NoteCard } from "./NoteCard";
import { NoteForm } from "./NoteForm";
import { ConfirmModal } from "@/components/common/ConfirmModal";
import type { TeacherNoteEntity, QueryTeacherNotesDto } from "@/types/teacher-notes";

interface TeacherNoteBoardProps {
  locale: string;
  /** Filter to this teacherId by default */
  teacherId?: string;
}

export function TeacherNoteBoard({ locale, teacherId }: TeacherNoteBoardProps) {
  const t = useTranslations("teacherNotes");
  const { data: me, isLoading: meLoading, isPending: mePending, error: meError } = useMe();
  const currentTeacherId = teacherId || me?.user?.id || "";
  const isTeacherIdentityResolving = meLoading || mePending;

  const [filters, setFilters] = useState<QueryTeacherNotesDto>({
    page: 1,
    limit: 20,
    sortBy: "date",
    sortOrder: "desc",
    teacherId: currentTeacherId || undefined,
  });
  const [search, setSearch] = useState("");
  const [privacyFilter, setPrivacyFilter] = useState<"all" | "private" | "public">("all");

  // Form & delete state
  const [formOpen, setFormOpen] = useState(false);
  const [editNote, setEditNote] = useState<TeacherNoteEntity | undefined>();
  const [deleteTarget, setDeleteTarget] = useState<TeacherNoteEntity | undefined>();

  const deleteMutation = useDeleteTeacherNote();

  const { data, isLoading } = useTeacherNoteList({
    ...filters,
    teacherId: currentTeacherId || undefined,
    search: search || undefined,
    isPrivate:
      privacyFilter === "all" ? undefined : privacyFilter === "private",
  });
  const notesPayload = (data as any)?.data ?? data;

  const notes: TeacherNoteEntity[] = Array.isArray(notesPayload?.data) ? notesPayload.data : [];
  const total = notesPayload?.total ?? notesPayload?.meta?.total ?? 0;
  const totalPages = Math.ceil(total / (filters.limit ?? 20));

  const handleEdit = (note: TeacherNoteEntity) => {
    setEditNote(note);
    setFormOpen(true);
  };

  const handleCloseForm = () => {
    setEditNote(undefined);
    setFormOpen(false);
  };

  if (isTeacherIdentityResolving) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-border-light bg-surface-elevated py-16">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (meError || !currentTeacherId) {
    return (
      <div className="rounded-2xl border border-danger/20 bg-danger/5 p-4 text-sm text-danger-700">
        {t("errors.loadFailed")}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        {/* Search */}
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setFilters((p) => ({ ...p, page: 1 })); }}
            placeholder={t("filters.search")}
            className="w-full rounded-xl border border-border-light bg-surface-elevated py-2.5 ps-9 pe-4 text-sm placeholder:text-text-muted focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>

        <div className="flex items-center gap-2">
          {/* Privacy filter tabs */}
          <div className="flex items-center gap-1 rounded-xl border border-border-light bg-surface-secondary p-1">
            {(["all", "private", "public"] as const).map((val) => (
              <button
                key={val}
                onClick={() => setPrivacyFilter(val)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  privacyFilter === val
                    ? "bg-surface-elevated text-text-primary shadow-sm"
                    : "text-text-muted hover:text-text-secondary"
                }`}
              >
                {val === "all" ? t("filters.all") : t(`privacy.${val}`)}
              </button>
            ))}
          </div>

          {/* Add note */}
          <button
            onClick={() => { setEditNote(undefined); setFormOpen(true); }}
            className="flex items-center gap-2 rounded-xl bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs transition-colors hover:bg-brand-600"
          >
            <Plus className="h-4 w-4" />
            {t("actions.new")}
          </button>
        </div>
      </div>

      {/* Inline form */}
      {formOpen && (
        <NoteForm
          initialData={editNote}
          defaultTeacherId={currentTeacherId}
          onClose={handleCloseForm}
        />
      )}

      {/* Results count */}
      {!isLoading && (
        <p className="text-xs text-text-muted">{total} {t("teacher.totalNotes")}</p>
      )}

      {/* Card grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl bg-surface-tertiary" />
          ))}
        </div>
      ) : notes.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border-light bg-surface-elevated py-20 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-surface-secondary">
            <FileText className="h-6 w-6 text-text-muted" />
          </div>
          <p className="text-sm font-medium text-text-secondary">{t("empty.noNotes")}</p>
          <p className="mt-1 text-xs text-text-muted">{t("empty.addHint")}</p>
          <button
            onClick={() => setFormOpen(true)}
            className="mt-4 flex items-center gap-1.5 rounded-xl bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600"
          >
            <Plus className="h-4 w-4" />
            {t("actions.new")}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {notes.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              locale={locale}
              onEdit={handleEdit}
              onDelete={setDeleteTarget}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => setFilters((p) => ({ ...p, page: Math.max(1, (p.page ?? 1) - 1) }))}
            disabled={(filters.page ?? 1) <= 1}
            className="rounded-lg border border-border-light px-3 py-1.5 text-sm text-text-secondary hover:bg-surface-secondary disabled:pointer-events-none disabled:opacity-40"
          >
            {t("pagination.previous")}
          </button>
          <span className="text-sm text-text-muted">
            {filters.page} / {totalPages}
          </span>
          <button
            onClick={() => setFilters((p) => ({ ...p, page: Math.min(totalPages, (p.page ?? 1) + 1) }))}
            disabled={(filters.page ?? 1) >= totalPages}
            className="rounded-lg border border-border-light px-3 py-1.5 text-sm text-text-secondary hover:bg-surface-secondary disabled:pointer-events-none disabled:opacity-40"
          >
            {t("pagination.next")}
          </button>
        </div>
      )}

      {/* Delete confirm modal */}
      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(undefined)}
        onConfirm={() =>
          deleteTarget &&
          deleteMutation.mutate(deleteTarget.id, { onSuccess: () => setDeleteTarget(undefined) })
        }
        title={t("confirm.deleteTitle")}
        message={t("confirm.delete")}
        confirmText={t("actions.delete")}
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
