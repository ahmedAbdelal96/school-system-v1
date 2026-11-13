'use client';

import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import { toast } from 'sonner';
import { FileText, Plus, Lock, Globe, MessageSquare } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import NativeSelect from '@/components/ui/native-select';
import { Modal } from '@/components/ui/modal';
import httpClient from '@/lib/api/http-client';
import { Student } from '@/types/students';
import type { TeacherNoteEntity } from '@/types/teacher-notes';

interface NotesTabProps {
  student: Student;
  canManageNotes?: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isTeacherNote(value: unknown): value is TeacherNoteEntity {
  return isRecord(value) && typeof value.id === 'string';
}

export function NotesTab({ student, canManageNotes = true }: NotesTabProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const queryClient = useQueryClient();
  const notesQuery = useQuery({
    queryKey: ['teacher-notes', student.id],
    queryFn: async () => {
      const response = await httpClient.get<unknown>('/teacher-notes', { params: { studentId: student.id } });
      const payload = response.data;
      if (Array.isArray(payload)) return payload.filter(isTeacherNote);
      if (isRecord(payload)) {
        const data = payload.data;
        if (Array.isArray(data)) return data.filter(isTeacherNote);
        const items = payload.items;
        if (Array.isArray(items)) return items.filter(isTeacherNote);
      }
      return [];
    },
  });
  const notes = notesQuery.data || [];
  const isLoading = notesQuery.isLoading;
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    type: 'ACADEMIC',
    isPrivate: false,
  });

  const handleAddNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.content.trim()) return;

    try {
      await httpClient.post('/teacher-notes', {
        studentId: student.id,
        title: formData.title || (isAr ? 'ملاحظة عامة' : 'General Note'),
        content: formData.content,
        type: formData.type,
        isPrivate: formData.isPrivate,
      });

      toast.success(isAr ? 'تم إضافة الملاحظة بنجاح' : 'Note added successfully');
      setIsAddModalOpen(false);
      setFormData({
        title: '',
        content: '',
        type: 'ACADEMIC',
        isPrivate: false,
      });
      await queryClient.invalidateQueries({ queryKey: ['teacher-notes', student.id] });
    } catch (err: any) {
      toast.error(err?.response?.data?.message || (isAr ? 'فشل إضافة الملاحظة' : 'Failed to add note'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-text-primary">
            {isAr ? 'ملاحظات المعلمين والإدارة' : 'Teacher & Administrative Notes'}
          </h2>
          <p className="text-xs text-text-secondary mt-0.5">
            {isAr
              ? 'ملاحظات متابعة أداء الطالب والسلوك والمشاهدات الأكاديمية'
              : 'Academic tracking notes, behavioral observations, and administrative remarks'}
          </p>
        </div>

        {canManageNotes && (
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsAddModalOpen(true)}
            startIcon={<Plus className="h-4 w-4" />}
          >
            {isAr ? 'إضافة ملاحظة جديدة' : 'Add New Note'}
          </Button>
        )}
      </div>

      {/* Notes List */}
      <div className="rounded-2xl border border-border-strong bg-surface-primary p-4 shadow-theme-xs space-y-3">
        <h3 className="text-sm font-bold text-text-primary border-b border-border-light pb-3">
          {isAr ? 'سجل الملاحظات' : 'Notes Timeline'}
        </h3>

        {isLoading ? (
          <div className="p-8 text-center text-xs text-text-secondary">
            {isAr ? 'جاري تحميل الملاحظات…' : 'Loading notes timeline…'}
          </div>
        ) : notes.length === 0 ? (
          <div className="p-8 text-center text-xs text-text-secondary space-y-2">
            <MessageSquare className="h-8 w-8 text-text-secondary mx-auto opacity-40" />
            <p>{isAr ? 'لا توجد ملاحظات مسجلة لهذا الطالب' : 'No teacher or administrative notes recorded for this student'}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {notes.map((n) => (
              <div
                key={n.id || `${n.createdAt}-${n.title}`}
                className="rounded-xl border border-border-light bg-surface-tertiary/40 p-4 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-text-primary text-sm">
                      {n.title || (isAr ? 'ملاحظة' : 'Note')}
                    </span>
                    <span className="rounded-full bg-primary/10 text-primary px-2.5 py-0.5 font-bold">
                      {n.type || 'GENERAL'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-text-secondary">
                    {n.isPrivate ? (
                      <span className="flex items-center gap-1 text-amber-600 font-medium">
                        <Lock className="h-3 w-3" />
                        {isAr ? 'خاصة' : 'Private'}
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-emerald-600 font-medium">
                        <Globe className="h-3 w-3" />
                        {isAr ? 'عامة' : 'Public'}
                      </span>
                    )}
                    <span>{n.createdAt ? new Date(n.createdAt).toLocaleDateString() : '—'}</span>
                  </div>
                </div>

                <p className="text-text-primary leading-relaxed">{n.content}</p>

                {n.teacher?.fullName && (
                  <div className="text-[11px] text-text-secondary pt-1">
                    {isAr ? `الكاتب: ${n.teacher.fullName}` : `By: ${n.teacher.fullName}`}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Note Modal */}
      <Modal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} className="max-w-md p-6">
        <form onSubmit={handleAddNoteSubmit} className="space-y-4">
          <h3 className="text-lg font-bold text-text-primary border-b border-border-light pb-3">
            {isAr ? 'إضافة ملاحظة جديدة' : 'Add New Student Note'}
          </h3>

          <div>
            <label className="text-xs font-semibold block mb-1">
              {isAr ? 'عنوان الملاحظة' : 'Note Title'}
            </label>
            <Input
              value={formData.title}
              onChange={(e) => setFormData((p) => ({ ...p, title: e.target.value }))}
              placeholder={isAr ? 'مثال: ملاحظة تفوق أكاديمي' : 'e.g., Academic Progress Note'}
            />
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1">
              {isAr ? 'نوع الملاحظة' : 'Note Type'}
            </label>
            <NativeSelect
              value={formData.type}
              onChange={(e) => setFormData((p) => ({ ...p, type: e.target.value }))}
            >
              <option value="ACADEMIC">{isAr ? 'أكاديمي' : 'Academic'}</option>
              <option value="BEHAVIORAL">{isAr ? 'سلوكي' : 'Behavioral'}</option>
              <option value="GENERAL">{isAr ? 'عام' : 'General'}</option>
            </NativeSelect>
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1">
              {isAr ? 'محتوى الملاحظة' : 'Note Content'}
            </label>
            <Input
              value={formData.content}
              onChange={(e) => setFormData((p) => ({ ...p, content: e.target.value }))}
              placeholder={isAr ? 'اكتب الملاحظة هنا…' : 'Type note content here…'}
              required
            />
          </div>

          <div className="flex items-center gap-2 pt-2">
            <input
              type="checkbox"
              id="isPrivateNoteCheckbox"
              checked={formData.isPrivate}
              onChange={(e) => setFormData((p) => ({ ...p, isPrivate: e.target.checked }))}
              className="h-4 w-4 rounded border-gray-300 text-primary"
            />
            <label htmlFor="isPrivateNoteCheckbox" className="text-xs font-semibold">
              {isAr ? 'ملاحظة خاصة (للإدارة والمعلمين فقط)' : 'Private note (Internal only)'}
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-border-light">
            <Button variant="ghost" type="button" onClick={() => setIsAddModalOpen(false)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button variant="primary" type="submit">
              {isAr ? 'حفظ الملاحظة' : 'Save Note'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default NotesTab;
