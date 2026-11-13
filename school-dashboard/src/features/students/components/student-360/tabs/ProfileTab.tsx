'use client';

import React, { useState } from 'react';
import { useLocale } from 'next-intl';
import { toast } from 'sonner';
import { User, Phone, Mail, MapPin, Calendar, Globe, IdCard, Edit3 } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import NativeSelect from '@/components/ui/native-select';
import DatePicker from '@/components/ui/date-picker';
import { Modal } from '@/components/ui/modal';
import { Student } from '@/types/students';
import { useUpdateUser } from '@/lib/api/hooks/use-users';

interface ProfileTabProps {
  student: Student;
  canEdit?: boolean;
}

export function ProfileTab({ student, canEdit = true }: ProfileTabProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';
  const [isEditOpen, setIsEditOpen] = useState(false);

  const user = student.users;
  const updateMutation = useUpdateUser();

  // Form State
  const [formData, setFormData] = useState({
    fullName: user?.fullName || '',
    nameAr: user?.nameAr || '',
    phone: user?.phone || '',
    email: user?.email || '',
    birthDate: student.birthDate ? student.birthDate.split('T')[0] : '',
    gender: student.gender || 'MALE',
    nationality: student.nationality || '',
    nationalId: student.nationalId || '',
    address: student.address || '',
  });

  const handleOpenEdit = () => {
    setFormData({
      fullName: user?.fullName || '',
      nameAr: user?.nameAr || '',
      phone: user?.phone || '',
      email: user?.email || '',
      birthDate: student.birthDate ? student.birthDate.split('T')[0] : '',
      gender: student.gender || 'MALE',
      nationality: student.nationality || '',
      nationalId: student.nationalId || '',
 address: student.address || '',
    });
    setIsEditOpen(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateMutation.mutateAsync({
        id: student.userId,
        data: {
          fullName: formData.fullName,
          nameAr: formData.nameAr,
          phone: formData.phone,
        },
      });

      toast.success(isAr ? 'تم تحديث بيانات الطالب بنجاح' : 'Profile updated successfully');
      setIsEditOpen(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || (isAr ? 'فشل تحديث البيانات' : 'Failed to update profile'));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-text-primary">
            {isAr ? 'البيانات الشخصية والاتصال' : 'Personal & Contact Information'}
          </h2>
          <p className="text-xs text-text-secondary mt-0.5">
            {isAr
              ? 'معلومات الهوية وتفاصيل الاتصال الخاصة بالحساب'
              : 'Identity details, national ID, and contact information'}
          </p>
        </div>

        {canEdit && (
          <Button
            variant="primary"
            size="sm"
            onClick={handleOpenEdit}
            startIcon={<Edit3 className="h-4 w-4" />}
          >
            {isAr ? 'تعديل البيانات' : 'Edit Profile'}
          </Button>
        )}
      </div>

      {/* Profile Details Grid */}
      <div className="rounded-2xl border border-border-strong bg-surface-primary p-6 shadow-theme-xs space-y-6">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="flex items-start gap-3">
            <User className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <span className="text-xs text-text-secondary block">{isAr ? 'الاسم بالكامل (إنجليزي):' : 'Full Name (English):'}</span>
              <span className="text-sm font-bold text-text-primary">{user?.fullName || '—'}</span>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <User className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <span className="text-xs text-text-secondary block">{isAr ? 'الاسم بالكامل (عربي):' : 'Full Name (Arabic):'}</span>
              <span className="text-sm font-bold text-text-primary">{user?.nameAr || '—'}</span>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Mail className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <span className="text-xs text-text-secondary block">{isAr ? 'البريد الإلكتروني:' : 'Email Address:'}</span>
              <span className="text-sm font-bold text-text-primary">{user?.email || '—'}</span>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Phone className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <span className="text-xs text-text-secondary block">{isAr ? 'رقم الهاتف:' : 'Phone Number:'}</span>
              <span className="text-sm font-bold text-text-primary">{user?.phone || '—'}</span>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Calendar className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <span className="text-xs text-text-secondary block">{isAr ? 'تاريخ الميلاد:' : 'Date of Birth:'}</span>
              <span className="text-sm font-bold text-text-primary">
                {student.birthDate ? new Date(student.birthDate).toLocaleDateString() : '—'}
              </span>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Globe className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <span className="text-xs text-text-secondary block">{isAr ? 'الجنسية / الجنس:' : 'Nationality / Gender:'}</span>
              <span className="text-sm font-bold text-text-primary">
                {student.nationality || '—'} ({student.gender || 'MALE'})
              </span>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <IdCard className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <span className="text-xs text-text-secondary block">{isAr ? 'الرقم القومي / الهوية:' : 'National ID / Iqama:'}</span>
              <span className="text-sm font-bold text-text-primary">{student.nationalId || '—'}</span>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <MapPin className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <span className="text-xs text-text-secondary block">{isAr ? 'العنوان:' : 'Address:'}</span>
              <span className="text-sm font-bold text-text-primary">{student.address || '—'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Profile Edit Modal (Identity & Contact details only!) */}
      <Modal isOpen={isEditOpen} onClose={() => setIsEditOpen(false)} className="max-w-xl p-6">
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <h3 className="text-lg font-bold text-text-primary border-b border-border-light pb-3">
            {isAr ? 'تعديل البيانات الشخصية' : 'Edit Personal Information'}
          </h3>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="text-xs font-semibold block mb-1">
                {isAr ? 'الاسم بالكامل (English)' : 'Full Name (English)'}
              </label>
              <Input
                value={formData.fullName}
                onChange={(e) => setFormData((p) => ({ ...p, fullName: e.target.value }))}
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold block mb-1">
                {isAr ? 'الاسم بالكامل (عربي)' : 'Full Name (Arabic)'}
              </label>
              <Input
                value={formData.nameAr}
                onChange={(e) => setFormData((p) => ({ ...p, nameAr: e.target.value }))}
              />
            </div>

            <div>
              <label className="text-xs font-semibold block mb-1">
                {isAr ? 'رقم الهاتف' : 'Phone Number'}
              </label>
              <Input
                value={formData.phone}
                onChange={(e) => setFormData((p) => ({ ...p, phone: e.target.value }))}
              />
            </div>

            <div>
              <label className="text-xs font-semibold block mb-1">
                {isAr ? 'تاريخ الميلاد' : 'Date of Birth'}
              </label>
              <DatePicker
                value={formData.birthDate}
                onChange={(val) => setFormData((p) => ({ ...p, birthDate: val }))}
              />
            </div>

            <div>
              <label className="text-xs font-semibold block mb-1">
                {isAr ? 'الجنس' : 'Gender'}
              </label>
              <NativeSelect
                value={formData.gender}
                onChange={(e) => setFormData((p) => ({ ...p, gender: e.target.value }))}
              >
                <option value="MALE">{isAr ? 'ذكر' : 'Male'}</option>
                <option value="FEMALE">{isAr ? 'أنثى' : 'Female'}</option>
              </NativeSelect>
            </div>

            <div>
              <label className="text-xs font-semibold block mb-1">
                {isAr ? 'الجنسية' : 'Nationality'}
              </label>
              <Input
                value={formData.nationality}
                onChange={(e) => setFormData((p) => ({ ...p, nationality: e.target.value }))}
              />
            </div>

            <div className="md:col-span-2">
              <label className="text-xs font-semibold block mb-1">
                {isAr ? 'الرقم القومي / الهوية' : 'National ID'}
              </label>
              <Input
                value={formData.nationalId}
                onChange={(e) => setFormData((p) => ({ ...p, nationalId: e.target.value }))}
              />
            </div>

            <div className="md:col-span-2">
              <label className="text-xs font-semibold block mb-1">
                {isAr ? 'العنوان' : 'Address'}
              </label>
              <Input
                value={formData.address}
                onChange={(e) => setFormData((p) => ({ ...p, address: e.target.value }))}
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-border-light">
            <Button variant="ghost" type="button" onClick={() => setIsEditOpen(false)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button variant="primary" type="submit" disabled={updateMutation.isPending}>
              {isAr ? 'حفظ التغييرات' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default ProfileTab;
