'use client';

import React, { useState } from 'react';
import { useLocale } from 'next-intl';
import { toast } from 'sonner';
import { Building2, X } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import NativeSelect from '@/components/ui/native-select';
import { Modal } from '@/components/ui/modal';
import { useCreatePartner } from '../hooks/use-partner-management';

interface CreatePartnerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CreatePartnerModal({ isOpen, onClose }: CreatePartnerModalProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const createMutation = useCreatePartner();

  // Form State
  const [businessName, setBusinessName] = useState('');
  const [legalName, setLegalName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [businessType, setBusinessType] = useState('SERVICE');
  const [primaryContactName, setPrimaryContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [address, setAddress] = useState('');
  const [website, setWebsite] = useState('');
  const [description, setDescription] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (businessName.trim().length < 2) {
      toast.error(isAr ? 'يرجى إدخال اسم التجاري للشريك' : 'Business name is required');
      return;
    }

    try {
      await createMutation.mutateAsync({
        businessName: businessName.trim(),
        legalName: legalName.trim() || undefined,
        displayName: displayName.trim() || businessName.trim(),
        businessType: businessType.trim(),
        primaryContactName: primaryContactName.trim() || undefined,
        contactEmail: contactEmail.trim() || undefined,
        contactPhone: contactPhone.trim() || undefined,
        address: address.trim() || undefined,
        website: website.trim() || undefined,
        description: description.trim() || undefined,
      });

      toast.success(isAr ? 'تم إضافة الشريك بنجاح (حالة محتمل)' : 'Partner onboarded successfully');
      // Reset form
      setBusinessName('');
      setLegalName('');
      setDisplayName('');
      setBusinessType('SERVICE');
      setPrimaryContactName('');
      setContactEmail('');
      setContactPhone('');
      setAddress('');
      setWebsite('');
      setDescription('');
      onClose();
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      const errorStr = Array.isArray(msg) ? msg.join(', ') : msg;
      toast.error(errorStr || (isAr ? 'فشل إضافة الشريك' : 'Failed to create partner'));
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-2xl p-6">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center justify-between border-b border-border-light pb-3">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-bold text-text-primary">
              {isAr ? 'إضافة شريك أعمال جديد' : 'Onboard New Business Partner'}
            </h3>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 text-xs">
          {/* Business Name */}
          <div className="sm:col-span-2">
            <label className="font-semibold block mb-1">
              {isAr ? 'اسم التجاري للشريك *' : 'Business Name *'}
            </label>
            <Input
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder={isAr ? 'مثال: شركة النور للخدمات التعليمية' : 'e.g., Al-Noor Educational Services'}
              required
              minLength={2}
            />
          </div>

          {/* Legal Name */}
          <div>
            <label className="font-semibold block mb-1">
              {isAr ? 'الاسم القانوني (حسب السجل التجاري)' : 'Legal Name'}
            </label>
            <Input
              value={legalName}
              onChange={(e) => setLegalName(e.target.value)}
              placeholder={isAr ? 'الاسم الرسمي في الأوراق الرسمية' : 'Official Registered Legal Name'}
            />
          </div>

          {/* Display Name */}
          <div>
            <label className="font-semibold block mb-1">
              {isAr ? 'اسم العرض في النظام' : 'Display Name'}
            </label>
            <Input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={isAr ? 'اسم الشريك المختصر' : 'Short display title'}
            />
          </div>

          {/* Business Type */}
          <div>
            <label className="font-semibold block mb-1">
              {isAr ? 'تصنيف/نوع النشاط *' : 'Business Type *'}
            </label>
            <NativeSelect
              value={businessType}
              onChange={(e) => setBusinessType(e.target.value)}
              required
            >
              <option value="SERVICE">{isAr ? 'خدمات تعليمية / تدريب' : 'Educational / Training Services'}</option>
              <option value="RETAIL">{isAr ? 'تجزئة ومستلزمات مدرسية' : 'Retail & School Supplies'}</option>

              <option value="HEALTHCARE">{isAr ? 'رعاية صحية وطبية' : 'Healthcare & Medical'}</option>

              <option value="TRANSPORT">{isAr ? 'خدمات نقل وتوصيل' : 'Transportation Services'}</option>

              <option value="ENTERTAINMENT">{isAr ? 'ترفيه وفعاليات' : 'Entertainment & Events'}</option>

              <option value="TECHNOLOGY">{isAr ? 'تكنولوجيا وبرمجيات' : 'Technology & Software'}</option>

              <option value="OTHER">{isAr ? 'نشاط آخر' : 'Other Business'}</option>

            </NativeSelect>
          </div>

          {/* Primary Contact Person */}
          <div>
            <label className="font-semibold block mb-1">
              {isAr ? 'اسم المسؤول / مسؤول الاتصال' : 'Primary Contact Person'}
            </label>
            <Input
              value={primaryContactName}
              onChange={(e) => setPrimaryContactName(e.target.value)}
              placeholder={isAr ? 'اسم الشخص المسؤول' : 'Contact person name'}
            />
          </div>

          {/* Email */}
          <div>
            <label className="font-semibold block mb-1">
              {isAr ? 'البريد الإلكتروني للتواصل' : 'Contact Email'}
            </label>
            <Input
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="partner@domain.com"
            />
          </div>

          {/* Phone */}
          <div>
            <label className="font-semibold block mb-1">
              {isAr ? 'رقم الهاتف' : 'Contact Phone'}
            </label>
            <Input
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="+20 100 000 0000"
            />
          </div>

          {/* Website */}
          <div>
            <label className="font-semibold block mb-1">
              {isAr ? 'الموقع الإلكتروني' : 'Website'}
            </label>
            <Input
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://example.com"
            />
          </div>

          {/* Address */}
          <div>
            <label className="font-semibold block mb-1">
              {isAr ? 'العنوان' : 'Business Address'}
            </label>
            <Input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={isAr ? 'العنوان والفرع الرئيسي' : 'Main branch address'}
            />
          </div>

          {/* Description */}
          <div className="sm:col-span-2">
            <label className="font-semibold block mb-1">
              {isAr ? 'نبذة عن الشريك وعلاقة العمل' : 'Description / Partnership Context'}
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={isAr ? 'اكتب تفاصيل وملاحظات إضافية حول الشريك…' : 'Provide additional details about this partner…'}
              rows={3}
              className="w-full rounded-xl border border-border-strong bg-surface-primary p-3 text-xs text-text-primary focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex justify-end gap-3 pt-4 border-t border-border-light">
          <Button variant="ghost" type="button" onClick={onClose}>
            {isAr ? 'إلغاء' : 'Cancel'}
          </Button>
          <Button variant="primary" type="submit" disabled={createMutation.isPending}>
            {createMutation.isPending
              ? isAr
                ? 'جاري الإضافة…'
                : 'Submitting…'
              : isAr
              ? 'إضافة الشريك'
              : 'Onboard Partner'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default CreatePartnerModal;
