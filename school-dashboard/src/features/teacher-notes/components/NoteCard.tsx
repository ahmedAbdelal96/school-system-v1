"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { format } from "date-fns";
import { Lock, Globe, UserCircle, GraduationCap, Pencil, Trash2, Calendar } from "lucide-react";
import type { TeacherNoteEntity } from "@/types/teacher-notes";

interface NoteCardProps {
  note: TeacherNoteEntity;
  locale: string;
  onEdit?: (note: TeacherNoteEntity) => void;
  onDelete?: (note: TeacherNoteEntity) => void;
  /** Hide action buttons (e.g. parent/read-only view) */
  readOnly?: boolean;
}

export function NoteCard({ note, locale, onEdit, onDelete, readOnly = false }: NoteCardProps) {
  const t = useTranslations("teacherNotes");
  const isAr = locale === "ar";

  const studentName = isAr && note.studentNameAr ? note.studentNameAr : note.studentName;
  const teacherName = isAr && note.teacherNameAr ? note.teacherNameAr : note.teacherName;
  const isPrivate = note.isPrivate ?? true;

  return (
    <div className={`group relative flex flex-col gap-3 rounded-2xl border bg-surface-elevated p-4 shadow-theme-xs transition-all duration-200 hover:shadow-theme-md ${
      isPrivate
        ? "border-s-2 border-s-warning-400 border-border-light"
        : "border-s-2 border-s-success-400 border-border-light"
    }`}>
      {/* Privacy badge */}
      <div className="flex items-center justify-between gap-2">
        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
          isPrivate
            ? "bg-warning-500/10 text-warning-600"
            : "bg-success-500/10 text-success-600"
        }`}>
          {isPrivate ? (
            <><Lock className="h-2.5 w-2.5" />{t("privacy.private")}</>
          ) : (
            <><Globe className="h-2.5 w-2.5" />{t("privacy.public")}</>
          )}
        </span>

        {/* Date */}
        {note.date && (
          <span className="flex items-center gap-1 text-[11px] text-text-muted">
            <Calendar className="h-3 w-3" />
            {format(new Date(note.date), "MMM d, yyyy")}
          </span>
        )}
      </div>

      {/* Note content */}
      <p className="flex-1 text-sm leading-relaxed text-text-primary whitespace-pre-wrap line-clamp-4">
        {note.note}
      </p>

      {/* Footer: student + teacher */}
      <div className="flex items-end justify-between gap-2 border-t border-border-light pt-3">
        <div className="space-y-1 min-w-0">
          {/* Student */}
          {studentName && (
            <div className="flex items-center gap-1.5 min-w-0">
              <GraduationCap className="h-3.5 w-3.5 flex-shrink-0 text-brand-500" />
              <span className="truncate text-xs font-medium text-text-primary">{studentName}</span>
              {note.studentCode && <span className="text-xs text-text-muted"><bdi>{note.studentCode}</bdi></span>}
              {note.studentClassName && (
                <span className="flex-shrink-0 rounded bg-surface-secondary px-1.5 py-0.5 text-[10px] text-text-muted">
                  {note.studentClassName}
                </span>
              )}
            </div>
          )}

          {/* Teacher */}
          {teacherName && (
            <div className="flex items-center gap-1.5">
              <UserCircle className="h-3.5 w-3.5 flex-shrink-0 text-text-muted" />
              <span className="text-xs text-text-muted">{teacherName}</span>
            </div>
          )}
        </div>

        {/* Actions */}
        {!readOnly && (
          <div className="flex flex-shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
            {onEdit && (
              <button
                onClick={() => onEdit(note)}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-brand-500/10 hover:text-brand-500"
                title={t("actions.edit")}
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            )}
            {onDelete && (
              <button
                onClick={() => onDelete(note)}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-error-500/10 hover:text-error-500"
                title={t("actions.delete")}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
