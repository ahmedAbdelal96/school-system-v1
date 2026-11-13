'use client';

import React, { useState } from 'react';
import { useLocale } from 'next-intl';
import { toast } from 'sonner';
import { GraduationCap, Plus, Calendar, CheckCircle2, Clock } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import NativeSelect from '@/components/ui/native-select';
import { Modal } from '@/components/ui/modal';
import PlacementStatusBadge from '../../placement/PlacementStatusBadge';
import { Student } from '@/types/students';
import { AcademicYear } from '@/types/academic-years';
import { useGradeLevels, useClassesByGrade } from '@/lib/api/hooks/use-academic';
import {
  useAllStudentEnrollments,
  useEnrollStudent,
} from '@/lib/api/hooks/use-student-placement';

interface AcademicEnrollmentTabProps {
  student: Student;
  academicYears: AcademicYear[];
  canEnroll?: boolean;
}

export function AcademicEnrollmentTab({
  student,
  academicYears,
  canEnroll = true,
}: AcademicEnrollmentTabProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';
  const [isEnrollModalOpen, setIsEnrollModalOpen] = useState(false);

  const { data: enrollments = [], isLoading } = useAllStudentEnrollments(student.id);
  const enrollMutation = useEnrollStudent();

  // Form State for New Academic Enrollment
  const [selectedYearId, setSelectedYearId] = useState(academicYears[0]?.id || '');
  const [selectedGradeId, setSelectedGradeId] = useState('');
  const [selectedClassId, setSelectedClassId] = useState('');

  const gradesQuery = useGradeLevels(student.schoolId);
  const rawGrades = gradesQuery.data;
  const gradeRows = Array.isArray(rawGrades)
    ? rawGrades
    : Array.isArray((rawGrades as any)?.data)
    ? (rawGrades as any).data
    : [];

  const classesQuery = useClassesByGrade(selectedGradeId);
  const rawClasses = classesQuery.data;
  const classRows = Array.isArray(rawClasses)
    ? rawClasses
    : Array.isArray((rawClasses as any)?.data)
    ? (rawClasses as any).data
    : [];

  const handleOpenModal = () => {
    setSelectedYearId(academicYears[0]?.id || '');
    setSelectedGradeId(gradeRows[0]?.id || '');
    setSelectedClassId('');
    setIsEnrollModalOpen(true);
  };

  const handleEnrollSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedYearId || !selectedGradeId) return;

    try {
      await enrollMutation.mutateAsync({
        studentId: student.id,
        academicYearId: selectedYearId,
        gradeLevelId: selectedGradeId,
        classId: selectedClassId || undefined,
      });

      toast.success(isAr ? 'تم قيد الطالب في العام الدراسي بنجاح' : 'Student enrolled in academic year successfully');
      setIsEnrollModalOpen(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || (isAr ? 'فشل القيد الأكاديمي' : 'Enrollment failed'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-text-primary">
            {isAr ? 'سجل القيد الأكاديمي عبر السنوات' : 'Academic Enrollment History'}
          </h2>
          <p className="text-xs text-text-secondary mt-0.5">
            {isAr
              ? 'سجل قيود الطالب في المراحل والفصول الدراسية لكل عام دراسي'
              : 'Historical academic year enrollment records and section assignments'}
          </p>
        </div>

        {canEnroll && (
          <Button
            variant="primary"
            size="sm"
            onClick={handleOpenModal}
            startIcon={<Plus className="h-4 w-4" />}
          >
            {isAr ? 'قيد في عام دراسي جديد' : 'Enroll in New Academic Year'}
          </Button>
        )}
      </div>

      {/* Enrollments Table */}
      <div className="rounded-2xl border border-border-strong bg-surface-primary shadow-theme-xs overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-xs text-text-secondary">
            {isAr ? 'جاري تحميل سجلات القيد…' : 'Loading enrollment history…'}
          </div>
        ) : enrollments.length === 0 ? (
          <div className="p-12 text-center text-xs text-text-secondary space-y-2">
            <GraduationCap className="h-10 w-10 text-text-secondary mx-auto opacity-50" />
            <p className="font-semibold">{isAr ? 'لا توجد سجلات قيد أكاديمي مدخلة' : 'No academic enrollment records found'}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-surface-tertiary border-b border-border-light text-text-secondary font-semibold">
                <tr>
                  <th className="px-4 py-3 text-start">{isAr ? 'العام الدراسي' : 'Academic Year'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'المرحلة الدراسية' : 'Grade Level'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'الفصل الدراسي' : 'Section Class'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'حالة القيد' : 'Status'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'حالة التسكين' : 'Placement Status'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'تاريخ التسجيل' : 'Created Date'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-light text-text-primary">
                {enrollments.map((rec) => {
                  const yearName = isAr && rec.academicYears?.nameAr ? rec.academicYears.nameAr : rec.academicYears?.name;
                  const gradeName = isAr && rec.gradeLevels?.nameAr ? rec.gradeLevels.nameAr : rec.gradeLevels?.name;
                  const className = rec.classes?.name;

                  return (
                    <tr key={rec.id} className="hover:bg-surface-tertiary/40">
                      <td className="px-4 py-3 font-bold text-primary">{yearName || rec.academicYearId}</td>
                      <td className="px-4 py-3 font-medium">{gradeName || rec.gradeLevelId}</td>
                      <td className="px-4 py-3 font-semibold">{className || (isAr ? 'غير مسكن' : 'Unassigned')}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 px-2.5 py-0.5 font-bold">
                          {isAr ? 'نشط' : 'Active'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <PlacementStatusBadge status={rec.placementStatus} />
                      </td>
                      <td className="px-4 py-3 text-text-secondary">
                        {(rec as any).createdAt ? new Date((rec as any).createdAt).toLocaleDateString() : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Enroll in New Academic Year Modal */}
      <Modal isOpen={isEnrollModalOpen} onClose={() => setIsEnrollModalOpen(false)} className="max-w-md p-6">
        <form onSubmit={handleEnrollSubmit} className="space-y-4">
          <h3 className="text-lg font-bold text-text-primary border-b border-border-light pb-3">
            {isAr ? 'قيد طالب في عام دراسي' : 'Enroll Student in Academic Year'}
          </h3>

          <div>
            <label className="text-xs font-semibold block mb-1">
              {isAr ? 'العام الدراسي' : 'Academic Year'}
            </label>
            <NativeSelect
              value={selectedYearId}
              onChange={(e) => setSelectedYearId(e.target.value)}
              required
            >
              {academicYears.map((y) => (
                <option key={y.id} value={y.id}>
                  {isAr && y.nameAr ? y.nameAr : y.name}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1">
              {isAr ? 'المرحلة الدراسية' : 'Grade Level'}
            </label>
            <NativeSelect
              value={selectedGradeId}
              onChange={(e) => {
                setSelectedGradeId(e.target.value);
                setSelectedClassId('');
              }}
              required
            >
              <option value="">{isAr ? 'اختر المرحلة…' : 'Select Grade Level…'}</option>
              {gradeRows.map((g: any) => (
                <option key={g.id} value={g.id}>
                  {isAr && g.nameAr ? g.nameAr : g.name}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1">
              {isAr ? 'تسكين اختياري في فصل' : 'Optional Class Section Placement'}
            </label>
            <NativeSelect
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
            >
              <option value="">{isAr ? 'ترك التسكين ملقًا (Pending)' : 'Leave section pending'}</option>
              {classRows.map((c: any) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-border-light">
            <Button variant="ghost" type="button" onClick={() => setIsEnrollModalOpen(false)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button variant="primary" type="submit" disabled={enrollMutation.isPending}>
              {isAr ? 'تأكيد القيد' : 'Confirm Enrollment'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default AcademicEnrollmentTab;
