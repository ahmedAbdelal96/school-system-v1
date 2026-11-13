'use client';

import React, { useCallback, useState, useEffect } from 'react';
import { useLocale } from 'next-intl';
import { toast } from 'sonner';
import { Users, UserPlus, Phone, Mail, Star, Trash2, CheckCircle2 } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import NativeSelect from '@/components/ui/native-select';
import { Modal } from '@/components/ui/modal';
import httpClient from '@/lib/api/http-client';
import { Student } from '@/types/students';

interface GuardiansFamilyTabProps {
  student: Student;
  canManageGuardians?: boolean;
}

export function GuardiansFamilyTab({
  student,
  canManageGuardians = true,
}: GuardiansFamilyTabProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const [parents, setParents] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);

  // Link Form state
  const [allSchoolParents, setAllSchoolParents] = useState<any[]>([]);
  const [selectedParentId, setSelectedParentId] = useState('');
  const [relationship, setRelationship] = useState('FATHER');
  const [isPrimary, setIsPrimary] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const normalizedRelationship = (value?: string) => value?.trim().toLowerCase();
  const isRelationshipAlreadyLinked = parents.some(
    (parent) => normalizedRelationship(parent.relationship) === normalizedRelationship(relationship),
  );

  const fetchParents = useCallback(() => {
    setIsLoading(true);
    httpClient
      .get(`/parents/student/${student.id}/parents`)
      .then((res) => {
        setParents(res.data || []);
        setIsLoading(false);
        const raw = res.data;
        const list = Array.isArray(raw) ? raw : Array.isArray((raw as any)?.data) ? (raw as any).data : [];
        setParents(list);
        setIsLoading(false);
      })
      .catch(() => {
        setParents([]);
        setIsLoading(false);
      });
  }, [student.id]);

  useEffect(() => {
    void fetchParents();
  }, [fetchParents]);

  const handleOpenLinkModal = () => {
    httpClient.get('/parents/school/current').then((res) => {
      const raw = res.data;
      const list = Array.isArray(raw) ? raw : Array.isArray((raw as any)?.data) ? (raw as any).data : [];
      setAllSchoolParents(list);
    });
    setSelectedParentId('');
    setRelationship('FATHER');
    setIsPrimary(false);
    setIsLinkModalOpen(true);
  };

  const handleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedParentId || isSubmitting) return;

    if (isRelationshipAlreadyLinked) {
      toast.error(
        isAr
          ? 'لا يمكن ربط أكثر من ولي أمر واحد بنفس صلة القرابة لهذا الطالب'
          : 'This student already has a guardian with this relationship',
      );
      return;
    }

    try {
      setIsSubmitting(true);
      await httpClient.post('/parents/link-student', {
        parentId: selectedParentId,
        studentId: student.id,
        relationship,
        isPrimary,
      });

      toast.success(isAr ? 'تم ربط ولي الأمر بالطالب بنجاح' : 'Guardian linked successfully');
      setIsLinkModalOpen(false);
      fetchParents();
    } catch (err: any) {
      const message = err?.response?.data?.message;
      toast.error(Array.isArray(message) ? message.join(', ') : message || (isAr ? 'فشل ربط ولي الأمر' : 'Failed to link guardian'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUnlink = async (parentId: string) => {
    if (!confirm(isAr ? 'هل أنت متأكد من إلغاء ربط ولي الأمر؟' : 'Are you sure you want to unlink this guardian?')) {
      return;
    }

    try {
      await httpClient.delete(`/parents/unlink-student/${parentId}/${student.id}`);
      toast.success(isAr ? 'تم إلغاء ربط ولي الأمر' : 'Guardian unlinked successfully');
      fetchParents();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || (isAr ? 'فشل إلغاء الربط' : 'Failed to unlink guardian'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-text-primary">
            {isAr ? 'أولياء الأمور المرتبطين بالطالب' : 'Linked Guardians & Parents'}
          </h2>
          <p className="text-xs text-text-secondary mt-0.5">
            {isAr
              ? 'البيانات الرسمية لأولياء الأمور وقنوات الاتصال المباشر'
              : 'Primary and secondary guardian links, contact details, and relationships'}
          </p>
        </div>

        {canManageGuardians && (
          <Button
            variant="primary"
            size="sm"
            onClick={handleOpenLinkModal}
            startIcon={<UserPlus className="h-4 w-4" />}
          >
            {isAr ? 'ربط ولي أمر جديد' : 'Link Guardian'}
          </Button>
        )}
      </div>

      {/* Guardians List Grid */}
      {isLoading ? (
        <div className="p-8 text-center text-xs text-text-secondary rounded-2xl border border-border-strong bg-surface-primary">
          {isAr ? 'جاري تحميل أولياء الأمور…' : 'Loading guardians list…'}
        </div>
      ) : parents.length === 0 ? (
        <div className="p-12 text-center text-xs text-text-secondary space-y-2 rounded-2xl border border-dashed border-border-strong bg-surface-primary">
          <Users className="h-10 w-10 text-text-secondary mx-auto opacity-50" />
          <p className="font-semibold">{isAr ? 'لا يوجد أولياء أمور مرتبطين بهذا الطالب' : 'No linked guardians found for this student'}</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {parents.map((p) => {
            const user = p.users || p.parent?.users;
            const parentId = p.id || p.parent?.id;
            const name = isAr && user?.nameAr ? user.nameAr : user?.fullName || 'Guardian';

            return (
              <div
                key={parentId || p.userId}
                className="rounded-2xl border border-border-strong bg-surface-primary p-5 shadow-theme-xs space-y-3"
              >
                <div className="flex items-center justify-between border-b border-border-light pb-3">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-950/40 flex items-center justify-center font-bold text-sm">
                      {name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-text-primary">{name}</h3>
                      <span className="text-xs text-text-secondary font-medium">
                        {p.relationship || 'GUARDIAN'}
                      </span>
                    </div>
                  </div>

                  {p.isPrimary && (
                    <span className="rounded-full bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 px-2.5 py-0.5 text-xs font-bold flex items-center gap-1">
                      <Star className="h-3 w-3 fill-current" />
                      {isAr ? 'الرئيسي' : 'Primary'}
                    </span>
                  )}
                </div>

                <div className="space-y-2 text-xs text-text-primary">
                  <div className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-text-secondary shrink-0" />
                    <span>{user?.phone || '—'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-text-secondary shrink-0" />
                    <span className="truncate">{user?.email || '—'}</span>
                  </div>
                </div>

                {canManageGuardians && parentId && (
                  <div className="pt-2 border-t border-border-light flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleUnlink(parentId)}
                      className="text-xs text-red-600 hover:underline font-semibold flex items-center gap-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{isAr ? 'إلغاء الربط' : 'Unlink'}</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Link Guardian Modal */}
      <Modal isOpen={isLinkModalOpen} onClose={() => setIsLinkModalOpen(false)} className="max-w-md p-6">
        <form onSubmit={handleLinkSubmit} className="space-y-4">
          <h3 className="text-lg font-bold text-text-primary border-b border-border-light pb-3">
            {isAr ? 'ربط ولي أمر بالطالب' : 'Link Guardian to Student'}
          </h3>

          <div>
            <label className="text-xs font-semibold block mb-1">
              {isAr ? 'اختر ولي الأمر' : 'Select Guardian'}
            </label>
            <NativeSelect
              value={selectedParentId}
              onChange={(e) => setSelectedParentId(e.target.value)}
              required
            >
              <option value="">{isAr ? 'اختر من قائمة أولياء الأمور…' : 'Select from guardians list…'}</option>
              {allSchoolParents.map((p) => {
                const name = isAr && p.users?.nameAr ? p.users.nameAr : p.users?.fullName || p.id;
                return (
                  <option key={p.id} value={p.userId}>
                    {name} ({p.users?.phone || 'No phone'})
                  </option>
                );
              })}
            </NativeSelect>
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1">
              {isAr ? 'صلة القرابة' : 'Relationship'}
            </label>
            <NativeSelect
              value={relationship}
              onChange={(e) => setRelationship(e.target.value)}
            >
              <option value="GRANDFATHER" disabled={parents.some((p) => normalizedRelationship(p.relationship) === 'grandfather')}>Grandfather</option>
              <option value="GRANDMOTHER" disabled={parents.some((p) => normalizedRelationship(p.relationship) === 'grandmother')}>Grandmother</option>
              <option value="FATHER">{isAr ? 'أب' : 'Father'}</option>
              <option value="MOTHER">{isAr ? 'أم' : 'Mother'}</option>
              <option value="GUARDIAN">{isAr ? 'ولي أمر / وصي' : 'Guardian'}</option>
              <option value="OTHER">{isAr ? 'آخر' : 'Other'}</option>
            </NativeSelect>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <input
              type="checkbox"
              id="isPrimaryCheckbox"
              checked={isPrimary}
              onChange={(e) => setIsPrimary(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-primary"
            />
            <label htmlFor="isPrimaryCheckbox" className="text-xs font-semibold">
              {isAr ? 'تعيين كولي أمر رئيسي للطالب' : 'Set as primary guardian'}
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-border-light">
            <Button variant="ghost" type="button" onClick={() => setIsLinkModalOpen(false)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button variant="primary" type="submit">
              {isAr ? 'تأكيد الربط' : 'Confirm Link'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default GuardiansFamilyTab;
