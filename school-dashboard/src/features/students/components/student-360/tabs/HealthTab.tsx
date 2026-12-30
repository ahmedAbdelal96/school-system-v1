'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { HeartPulse, Plus, ShieldAlert, AlertCircle, FileText, Pencil } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import NativeSelect from '@/components/ui/native-select';
import { Modal } from '@/components/ui/modal';
import httpClient from '@/lib/api/http-client';
import { useUpdateStudentHealthProfile } from '@/lib/api/hooks/use-students';
import { Student } from '@/types/students';
import type { StudentHealthProfile } from '@/types/student-profile';

interface HealthTabProps {
  student: Student;
  canManageHealth?: boolean;
  /** Permanent health profile from profile360; null = none recorded / no access */
  healthProfile?: StudentHealthProfile | null;
  healthProfileLoaded?: boolean;
  canEditHealthProfile?: boolean;
}

const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export function HealthTab({
  student,
  canManageHealth = true,
  healthProfile,
  healthProfileLoaded = false,
  canEditHealthProfile = false,
}: HealthTabProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';
  const t = useTranslations('students.profile360');
  const updateHealthProfile = useUpdateStudentHealthProfile(student.id);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    bloodType: '',
    allergies: '',
    chronicConditions: '',
    medications: '',
    notes: '',
  });

  const openProfileEditor = () => {
    setProfileForm({
      bloodType: healthProfile?.bloodType ?? '',
      allergies: healthProfile?.allergies ?? '',
      chronicConditions: healthProfile?.chronicConditions ?? '',
      medications: healthProfile?.medications ?? '',
      notes: healthProfile?.notes ?? '',
    });
    setIsEditingProfile(true);
  };

  const handleSaveHealthProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateHealthProfile.mutateAsync({
        bloodType: profileForm.bloodType || null,
        allergies: profileForm.allergies.trim() || null,
        chronicConditions: profileForm.chronicConditions.trim() || null,
        medications: profileForm.medications.trim() || null,
        notes: profileForm.notes.trim() || null,
      });
      toast.success(t('healthSaved'));
      setIsEditingProfile(false);
    } catch (err: any) {
      toast.error(
        err?.response?.status === 403
          ? t('healthForbidden')
          : err?.response?.data?.message || t('healthSaveError'),
      );
    }
  };

  const [records, setRecords] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // New Record Form State
  const [formData, setFormData] = useState({
    type: 'CONDITION',
    title: '',
    description: '',
    severity: 'LOW',
    doctorName: '',
  });

  const fetchHealthRecords = useCallback(() => {
    setIsLoading(true);
    Promise.all([
      httpClient.get(`/medical/students/${student.id}/records`),
      httpClient.get(`/medical/students/${student.id}/summary`).catch(() => null),
    ])
      .then(([recordsResponse, summaryResponse]) => {
        const raw = recordsResponse.data;
        setRecords(Array.isArray(raw) ? raw : raw?.data || []);
        setSummary(summaryResponse?.data || null);
        setIsLoading(false);
      })
      .catch(() => {
        setRecords([]);
        setIsLoading(false);
      });
  }, [student.id]);

  useEffect(() => {
    const timer = window.setTimeout(fetchHealthRecords, 0);
    return () => window.clearTimeout(timer);
  }, [fetchHealthRecords]);

  const handleAddRecordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) return;

    try {
      await httpClient.post('/medical/records', {
        studentId: student.id,
        diagnosis: formData.title,
        treatment: formData.description,
        doctorName: formData.doctorName,
        date: new Date().toISOString(),
      });

      toast.success(isAr ? 'تم إضافة السجل الطبي بنجاح' : 'Medical record added successfully');
      setIsAddModalOpen(false);
      setFormData({
        type: 'CONDITION',
        title: '',
        description: '',
        severity: 'LOW',
        doctorName: '',
      });
      fetchHealthRecords();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || (isAr ? 'فشل إضافة السجل الطبي' : 'Failed to add medical record'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-text-primary">
            {isAr ? 'الملف الطبي والسجلات الصحية' : 'Health Profile & Medical Records'}
          </h2>
          <p className="text-xs text-text-secondary mt-0.5">
            {isAr
              ? 'سجل الحالات الصحية، الحساسية، الإرشادات الطبية، والملاحظات'
              : 'Medical conditions, allergies, health warnings, and clinical notes'}
          </p>
        </div>

        {canManageHealth && (
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsAddModalOpen(true)}
            startIcon={<Plus className="h-4 w-4" />}
          >
            {isAr ? 'إضافة سجل طبي' : 'Add Medical Record'}
          </Button>
        )}
      </div>

      {/* Permanent health profile (follows the student across years) */}
      <section
        aria-label={t('healthProfileTitle')}
        className="rounded-2xl border border-rose-200 bg-rose-50/50 p-5 shadow-theme-xs dark:border-rose-950 dark:bg-rose-950/20"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-text-primary">
              <HeartPulse className="h-4 w-4 text-rose-600" aria-hidden />
              {t('healthProfileTitle')}
            </h3>
            <p className="mt-0.5 text-xs text-text-secondary">{t('healthProfileSubtitle')}</p>
          </div>
          {canEditHealthProfile && !isEditingProfile && (
            <Button variant="outline" size="sm" onClick={openProfileEditor} startIcon={<Pencil className="h-3.5 w-3.5" />}>
              {t('editHealthProfile')}
            </Button>
          )}
        </div>

        {!healthProfileLoaded ? (
          <div className="mt-4 h-20 animate-pulse rounded-xl bg-surface-tertiary" aria-busy="true" />
        ) : isEditingProfile ? (
          <form onSubmit={handleSaveHealthProfile} className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold" htmlFor="health-blood-type">
                {t('bloodType')}
              </label>
              <NativeSelect
                id="health-blood-type"
                value={profileForm.bloodType}
                onChange={(e) => setProfileForm((p) => ({ ...p, bloodType: e.target.value }))}
              >
                <option value="">{t('notRecorded')}</option>
                {BLOOD_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold" htmlFor="health-allergies">
                {t('allergies')}
              </label>
              <Input
                id="health-allergies"
                value={profileForm.allergies}
                onChange={(e) => setProfileForm((p) => ({ ...p, allergies: e.target.value }))}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold" htmlFor="health-chronic">
                {t('chronicConditions')}
              </label>
              <Input
                id="health-chronic"
                value={profileForm.chronicConditions}
                onChange={(e) => setProfileForm((p) => ({ ...p, chronicConditions: e.target.value }))}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold" htmlFor="health-medications">
                {t('medications')}
              </label>
              <Input
                id="health-medications"
                value={profileForm.medications}
                onChange={(e) => setProfileForm((p) => ({ ...p, medications: e.target.value }))}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold" htmlFor="health-notes">
                {t('healthNotes')}
              </label>
              <Input
                id="health-notes"
                value={profileForm.notes}
                onChange={(e) => setProfileForm((p) => ({ ...p, notes: e.target.value }))}
              />
            </div>
            <div className="flex justify-end gap-3 sm:col-span-2">
              <Button variant="ghost" type="button" onClick={() => setIsEditingProfile(false)}>
                {t('cancel')}
              </Button>
              <Button variant="primary" type="submit" disabled={updateHealthProfile.isPending}>
                {t('saveHealthProfile')}
              </Button>
            </div>
          </form>
        ) : !healthProfile ? (
          <p className="mt-4 text-xs font-medium text-text-secondary">
            {canEditHealthProfile ? t('healthProfileEmpty') : t('healthProfileNoPermission')}
          </p>
        ) : (
          <>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(
                [
                  [t('bloodType'), healthProfile.bloodType],
                  [t('allergies'), healthProfile.allergies],
                  [t('chronicConditions'), healthProfile.chronicConditions],
                  [t('medications'), healthProfile.medications],
                  [t('healthNotes'), healthProfile.notes],
                ] as Array<[string, string | null]>
              ).map(([label, value]) => (
                <div key={label} className="rounded-xl bg-surface-primary px-3 py-2.5">
                  <dt className="text-[11px] font-medium text-text-muted">{label}</dt>
                  <dd className="mt-0.5 text-sm font-bold text-text-primary">
                    {value ? <bdi>{value}</bdi> : <span className="font-medium text-text-muted">{t('notRecorded')}</span>}
                  </dd>
                </div>
              ))}
            </dl>
            {healthProfile.updatedAt && (
              <p className="mt-3 text-[11px] text-text-muted">
                {t('healthUpdatedAt', {
                  date: new Date(healthProfile.updatedAt).toLocaleDateString(isAr ? 'ar-EG' : 'en-US', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  }),
                })}
              </p>
            )}
          </>
        )}
      </section>

      {/* Medical Summary Cards */}
      {summary && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-border-strong bg-surface-primary p-4 shadow-theme-xs flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600 dark:bg-red-950/40">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <span className="text-xs text-text-secondary block">{isAr ? 'الحساسية:' : 'Allergies:'}</span>
              <span className="text-sm font-bold text-text-primary">
                {summary.allergiesCount || 0}
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-border-strong bg-surface-primary p-4 shadow-theme-xs flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/40">
              <AlertCircle className="h-5 w-5" />
            </div>
            <div>
              <span className="text-xs text-text-secondary block">{isAr ? 'الحالات الخاصة:' : 'Conditions:'}</span>
              <span className="text-sm font-bold text-text-primary">
                {summary.conditionsCount || 0}
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-border-strong bg-surface-primary p-4 shadow-theme-xs flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/40">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div>
              <span className="text-xs text-text-secondary block">{isAr ? 'إجمالي السجلات:' : 'Total Records:'}</span>
              <span className="text-sm font-bold text-text-primary">{records.length}</span>
            </div>
          </div>
        </div>
      )}

      {/* Medical Records Table */}
      <div className="rounded-2xl border border-border-strong bg-surface-primary p-4 shadow-theme-xs space-y-3">
        <h3 className="text-sm font-bold text-text-primary border-b border-border-light pb-3">
          {isAr ? 'قائمة السجلات الطبية والصحية' : 'Medical Records History'}
        </h3>

        {isLoading ? (
          <div className="p-8 text-center text-xs text-text-secondary">
            {isAr ? 'جاري تحميل السجلات الطبية…' : 'Loading medical records…'}
          </div>
        ) : records.length === 0 ? (
          <div className="p-8 text-center text-xs text-text-secondary">
            {isAr ? 'لا توجد سجلات طبية مدخلة لهذا الطالب' : 'No medical records registered for this student'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-surface-tertiary border-b border-border-light text-text-secondary font-semibold">
                <tr>
                  <th className="px-4 py-2.5 text-start">{isAr ? 'التاريخ' : 'Date'}</th>
                  <th className="px-4 py-2.5 text-start">{isAr ? 'النوع' : 'Type'}</th>
                  <th className="px-4 py-2.5 text-start">{isAr ? 'العنوان' : 'Title'}</th>
                  <th className="px-4 py-2.5 text-start">{isAr ? 'الخطورة' : 'Severity'}</th>
                  <th className="px-4 py-2.5 text-start">{isAr ? 'الطبيب / المسجل' : 'Doctor / Recorder'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-light text-text-primary">
                {records.map((row) => (
                  <tr key={row.id || `${row.studentId}-${row.date}-${row.diagnosis}`} className="hover:bg-surface-tertiary/40">
                    <td className="px-4 py-2.5 font-semibold">
                      {row.date ? new Date(row.date).toLocaleDateString() : '—'}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/40 px-2.5 py-0.5 font-bold">
                        {row.type}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-bold">{row.title || row.diagnosis}</td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          row.severity === 'HIGH' || row.severity === 'CRITICAL'
                            ? 'bg-red-50 text-red-700'
                            : 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {row.severity || 'LOW'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-text-secondary">{row.doctorName || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Medical Record Modal */}
      <Modal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} className="max-w-md p-6">
        <form onSubmit={handleAddRecordSubmit} className="space-y-4">
          <h3 className="text-lg font-bold text-text-primary border-b border-border-light pb-3">
            {isAr ? 'إضافة سجل طبي جديد' : 'Add New Medical Record'}
          </h3>

          <div>
            <label className="text-xs font-semibold block mb-1">
              {isAr ? 'نوع السجل الطبي' : 'Record Type'}
            </label>
            <NativeSelect
              value={formData.type}
              onChange={(e) => setFormData((p) => ({ ...p, type: e.target.value }))}
            >
              <option value="ALLERGY">{isAr ? 'حساسية' : 'Allergy'}</option>
              <option value="CONDITION">{isAr ? 'حالة صحية' : 'Condition'}</option>
              <option value="MEDICATION">{isAr ? 'علاج / دواء' : 'Medication'}</option>
              <option value="INCIDENT">{isAr ? 'عارض صحي' : 'Incident'}</option>
            </NativeSelect>
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1">
              {isAr ? 'عنوان السجل' : 'Title'}
            </label>
            <Input
              value={formData.title}
              onChange={(e) => setFormData((p) => ({ ...p, title: e.target.value }))}
              placeholder={isAr ? 'مثال: حساسية البنسلين' : 'e.g., Penicillin Allergy'}
              required
            />
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1">
              {isAr ? 'مستوى الخطورة' : 'Severity Level'}
            </label>
            <NativeSelect
              value={formData.severity}
              onChange={(e) => setFormData((p) => ({ ...p, severity: e.target.value }))}
            >
              <option value="LOW">{isAr ? 'منخفض' : 'Low'}</option>
              <option value="MEDIUM">{isAr ? 'متوسط' : 'Medium'}</option>
              <option value="HIGH">{isAr ? 'عالي / حرج' : 'High / Critical'}</option>
            </NativeSelect>
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1">
              {isAr ? 'اسم الطبيب المتابع' : 'Doctor Name'}
            </label>
            <Input
              value={formData.doctorName}
              onChange={(e) => setFormData((p) => ({ ...p, doctorName: e.target.value }))}
            />
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1">
              {isAr ? 'التفاصيل والإرشادات' : 'Description & Instructions'}
            </label>
            <Input
              value={formData.description}
              onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-border-light">
            <Button variant="ghost" type="button" onClick={() => setIsAddModalOpen(false)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button variant="primary" type="submit">
              {isAr ? 'حفظ السجل' : 'Save Record'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default HealthTab;
