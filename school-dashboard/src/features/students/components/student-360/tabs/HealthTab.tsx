'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useLocale } from 'next-intl';
import { toast } from 'sonner';
import { HeartPulse, Plus, ShieldAlert, AlertCircle, FileText } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import NativeSelect from '@/components/ui/native-select';
import { Modal } from '@/components/ui/modal';
import httpClient from '@/lib/api/http-client';
import { Student } from '@/types/students';

interface HealthTabProps {
  student: Student;
  canManageHealth?: boolean;
}

export function HealthTab({ student, canManageHealth = true }: HealthTabProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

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
