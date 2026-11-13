'use client';

import React, { useState, useEffect } from 'react';
import { useLocale } from 'next-intl';
import { toast } from 'sonner';
import { Plus, Paperclip, X, FileText, User, AlertCircle, Loader2 } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import NativeSelect from '@/components/ui/native-select';
import { Modal } from '@/components/ui/modal';
import { useComplaintCategories, useCreateComplaint } from '../hooks/use-complaints';
import { parentsApi } from '@/lib/api/parents';
import { uploadsStorageApi } from '@/lib/api/uploads-storage';
import { useMe } from '@/lib/api/hooks/use-auth';

interface CreateComplaintModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CreateComplaintModal({ isOpen, onClose }: CreateComplaintModalProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const meQuery = useMe();
  const user = meQuery.data?.user;
  const isParent = user?.roles?.includes('Parent');

  const { data: categories = [], isLoading: isCategoriesLoading } = useComplaintCategories(isOpen);
  const createMutation = useCreateComplaint();

  // Form State
  const [categoryId, setCategoryId] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [relatedStudentId, setRelatedStudentId] = useState('');
  
  // Children for parent users
  const [children, setChildren] = useState<Array<{ id: string; name: string }>>([]);
  const [isChildrenLoading, setIsChildrenLoading] = useState(false);

  // Uploads state
  const [attachments, setAttachments] = useState<Array<{ id: string; name: string; url?: string }>>([]);
  const [isUploading, setIsUploading] = useState(false);

  // Load parent children if user is Parent
  useEffect(() => {
    if (isOpen && isParent) {
      setIsChildrenLoading(true);
      parentsApi
        .getChildrenOverview()
        .then((res) => {
          const raw = res.data;
          const kids = Array.isArray(raw)
            ? raw
            : Array.isArray((raw as any)?.children)
            ? (raw as any).children
            : [];
          setChildren(
            kids.map((k: any) => ({
              id: k.studentId || k.id,
              name: isAr && k.nameAr ? k.nameAr : k.fullName || k.name || 'Child',
            })),
          );
          setIsChildrenLoading(false);
        })
        .catch(() => {
          setChildren([]);
          setIsChildrenLoading(false);
        });
    }
  }, [isOpen, isParent, isAr]);

  // Set default category when categories load
  useEffect(() => {
    if (categories.length > 0 && !categoryId) {
      setCategoryId(categories[0].id);
    }
  }, [categories, categoryId]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    try {
      const uploadedList: Array<{ id: string; name: string; url?: string }> = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const res = await uploadsStorageApi.uploadFile({ file, category: 'Document' });
        const uploadedData = res.data as any;
        if (uploadedData?.id) {
          uploadedList.push({
            id: uploadedData.id,
            name: uploadedData.originalName || file.name,
            url: uploadedData.url,
          });
        }
      }
      setAttachments((prev) => [...prev, ...uploadedList]);
      toast.success(isAr ? 'تم رفع المرفق بنجاح' : 'Attachment uploaded successfully');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || (isAr ? 'فشل رفع المرفق' : 'Failed to upload attachment'));
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleRemoveAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryId) {
      toast.error(isAr ? 'يرجى اختيار تصنيف الشكوى' : 'Please select a complaint category');
      return;
    }
    if (subject.trim().length < 3) {
      toast.error(isAr ? 'يجب أن يكون عنوان الشكوى 3 أحرف على الأقل' : 'Subject must be at least 3 characters');
      return;
    }
    if (description.trim().length < 5) {
      toast.error(isAr ? 'يجب أن تكون التفاصيل 5 أحرف على الأقل' : 'Description must be at least 5 characters');
      return;
    }

    try {
      await createMutation.mutateAsync({
        categoryId,
        subject: subject.trim(),
        description: description.trim(),
        relatedStudentId: relatedStudentId || undefined,
        attachmentIds: attachments.map((a) => a.id),
      });

      toast.success(isAr ? 'تم تقديم الشكوى بنجاح' : 'Complaint submitted successfully');
      setSubject('');
      setDescription('');
      setRelatedStudentId('');
      setAttachments([]);
      onClose();
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      const errorStr = Array.isArray(msg) ? msg.join(', ') : msg;
      toast.error(errorStr || (isAr ? 'فشل تقديم الشكوى' : 'Failed to submit complaint'));
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-lg p-6">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center justify-between border-b border-border-light pb-3">
          <h3 className="text-lg font-bold text-text-primary">
            {isAr ? 'تقديم شكوى / اقتراح جديد' : 'Submit New Complaint / Feedback'}
          </h3>
        </div>

        {/* Category Selector */}
        <div>
          <label className="text-xs font-semibold block mb-1">
            {isAr ? 'تصنيف الشكوى *' : 'Complaint Category *'}
          </label>
          {isCategoriesLoading ? (
            <div className="h-10 w-full bg-surface-tertiary rounded-xl animate-pulse" />
          ) : (
            <NativeSelect
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              required
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {isAr && c.nameAr ? c.nameAr : c.name}
                </option>
              ))}
            </NativeSelect>
          )}
        </div>

        {/* Related Student Selector (For Parents / Optional Context) */}
        {isParent && (
          <div>
            <label className="text-xs font-semibold block mb-1">
              {isAr ? 'الطالب المتعلق بالشكوى (اختياري)' : 'Related Student (Optional)'}
            </label>
            {isChildrenLoading ? (
              <div className="h-10 w-full bg-surface-tertiary rounded-xl animate-pulse" />
            ) : (
              <NativeSelect
                value={relatedStudentId}
                onChange={(e) => setRelatedStudentId(e.target.value)}
              >
                <option value="">{isAr ? 'شكوى عامة / غير محدد' : 'General / Unspecified'}</option>
                {children.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.name}
                  </option>
                ))}
              </NativeSelect>
            )}
          </div>
        )}

        {/* Subject */}
        <div>
          <label className="text-xs font-semibold block mb-1">
            {isAr ? 'عنوان الشكوى *' : 'Subject *'}
          </label>
          <Input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={isAr ? 'مثال: تأخر حافلة المدرسة' : 'e.g., School bus delay'}
            required
            minLength={3}
          />
        </div>

        {/* Description */}
        <div>
          <label className="text-xs font-semibold block mb-1">
            {isAr ? 'تفاصيل الشكوى *' : 'Description / Details *'}
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={isAr ? 'اكتب تفاصيل الشكوى بالتفصيل هنا…' : 'Provide full details of your concern…'}
            rows={4}
            className="w-full rounded-xl border border-border-strong bg-surface-primary p-3 text-xs text-text-primary focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            required
            minLength={5}
          />
        </div>

        {/* Attachments Upload */}
        <div>
          <label className="text-xs font-semibold block mb-1">
            {isAr ? 'المرفقات (صور / مستندات)' : 'Attachments (Images / Documents)'}
          </label>

          <div className="flex items-center gap-2">
            <label className="cursor-pointer inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-border-strong bg-surface-tertiary hover:bg-surface-secondary text-xs font-semibold text-text-primary transition-colors">
              {isUploading ? (
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
              ) : (
                <Paperclip className="h-4 w-4 text-text-secondary" />
              )}
              <span>{isAr ? 'إرفاق ملف' : 'Attach File'}</span>
              <input
                type="file"
                onChange={handleFileUpload}
                multiple
                className="hidden"
                disabled={isUploading}
              />
            </label>
          </div>

          {/* Attachments List */}
          {attachments.length > 0 && (
            <div className="mt-2 space-y-1">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="flex items-center justify-between p-2 rounded-lg bg-surface-tertiary border border-border-light text-xs"
                >
                  <span className="truncate font-medium text-text-primary max-w-[200px]">
                    {att.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveAttachment(att.id)}
                    className="text-red-500 hover:text-red-700 p-1"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex justify-end gap-3 pt-4 border-t border-border-light">
          <Button variant="ghost" type="button" onClick={onClose}>
            {isAr ? 'إلغاء' : 'Cancel'}
          </Button>
          <Button variant="primary" type="submit" disabled={createMutation.isPending || isUploading}>
            {createMutation.isPending
              ? isAr
                ? 'جاري الإرسال…'
                : 'Submitting…'
              : isAr
              ? 'إرسال الشكوى'
              : 'Submit Complaint'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default CreateComplaintModal;
