'use client';

import React, { useState } from 'react';
import { useLocale } from 'next-intl';
import { toast } from 'sonner';
import { Tag, Calendar } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import NativeSelect from '@/components/ui/native-select';
import DatePicker from '@/components/ui/date-picker';
import { Modal } from '@/components/ui/modal';
import { useCreateOffer, useUpdateOffer } from '../hooks/use-partner-management';
import { PartnerBenefitModel, PartnerFinancialDirection, PartnerOffer } from '../types/partner-management';

const DEFAULT_OFFER_VALID_FROM = new Date().toISOString().split('T')[0];
const DEFAULT_OFFER_VALID_UNTIL = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)
  .toISOString()
  .split('T')[0];

interface CreateEditOfferModalProps {
  isOpen: boolean;
  onClose: () => void;
  partnerId: string;
  offerToEdit?: PartnerOffer | null;
}

export function CreateEditOfferModal({
  isOpen,
  onClose,
  partnerId,
  offerToEdit,
}: CreateEditOfferModalProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const createMutation = useCreateOffer();
  const updateMutation = useUpdateOffer();

  // Form State
  const [title, setTitle] = useState(offerToEdit?.title || '');
  const [titleAr, setTitleAr] = useState(offerToEdit?.titleAr || '');
  const [description, setDescription] = useState(offerToEdit?.description || '');
  const [benefitModel, setBenefitModel] = useState<PartnerBenefitModel>(offerToEdit?.benefitModel || 'PERCENTAGE');
  const [benefitValue, setBenefitValue] = useState<number | ''>(offerToEdit?.benefitValue ?? 10);
  const [financialDirection, setFinancialDirection] = useState<PartnerFinancialDirection>(offerToEdit?.financialDirection || 'PARTNER_TO_SCHOOL');
  const [validFrom, setValidFrom] = useState(offerToEdit?.validFrom?.slice(0, 10) || DEFAULT_OFFER_VALID_FROM);
  const [validUntil, setValidUntil] = useState(offerToEdit?.validUntil?.slice(0, 10) || DEFAULT_OFFER_VALID_UNTIL);
  const [maxRedemptions, setMaxRedemptions] = useState<number | ''>(offerToEdit?.maxRedemptions ?? '');
  const [termsConditions, setTermsConditions] = useState(offerToEdit?.termsConditions || '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2) {
      toast.error(isAr ? 'عنوان العرض مطلوب' : 'Offer title is required');
      return;
    }
    if (description.trim().length < 2) {
      toast.error(isAr ? 'وصف العرض مطلوب' : 'Offer description is required');
      return;
    }
    if (!validFrom || !validUntil) {
      toast.error(isAr ? 'تاريخ بداية ونهاية الصلاحية مطلوبان' : 'Validity dates are required');
      return;
    }

    const numericValue = benefitModel !== 'NON_MONETARY' && benefitValue !== '' ? Number(benefitValue) : undefined;

    try {
      if (offerToEdit) {
        await updateMutation.mutateAsync({
          id: offerToEdit.id,
          payload: {
            title: title.trim(),
            titleAr: titleAr.trim() || undefined,
            description: description.trim(),
            benefitModel,
            benefitValue: numericValue,
            financialDirection,
            validFrom,
            validUntil,
            maxRedemptions: maxRedemptions !== '' ? Number(maxRedemptions) : undefined,
            termsConditions: termsConditions.trim() || undefined,
          },
        });
        toast.success(isAr ? 'تم تحديث العرض بنجاح' : 'Offer updated successfully');
      } else {
        await createMutation.mutateAsync({
          partnerId,
          payload: {
            title: title.trim(),
            titleAr: titleAr.trim() || undefined,
            description: description.trim(),
            benefitModel,
            benefitValue: numericValue,
            financialDirection,
            validFrom,
            validUntil,
            maxRedemptions: maxRedemptions !== '' ? Number(maxRedemptions) : undefined,
            termsConditions: termsConditions.trim() || undefined,
          },
        });
        toast.success(isAr ? 'تم إنشاء مسودة العرض بنجاح' : 'Draft offer created successfully');
      }
      onClose();
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      const errorStr = Array.isArray(msg) ? msg.join(', ') : msg;
      toast.error(errorStr || (isAr ? 'فشل حفظ العرض' : 'Failed to save offer'));
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-2xl p-6">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center justify-between border-b border-border-light pb-3">
          <div className="flex items-center gap-2">
            <Tag className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-bold text-text-primary">
              {offerToEdit
                ? isAr
                  ? 'تعديل عرض المسودة'
                  : 'Edit Draft Offer'
                : isAr
                ? 'إضافة عرض تجاري جديد (مسودة)'
                : 'Create New Commercial Offer (Draft)'}
            </h3>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 text-xs">
          {/* Title */}
          <div>
            <label className="font-semibold block mb-1">
              {isAr ? 'عنوان العرض (English) *' : 'Offer Title (English) *'}
            </label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={isAr ? 'مثال: خصم 10% لطلاب المدرسة' : 'e.g. 10% Student Discount'}
              required
            />
          </div>

          {/* Title Ar */}
          <div>
            <label className="font-semibold block mb-1">
              {isAr ? 'عنوان العرض (بالعربية)' : 'Offer Title (Arabic)'}
            </label>
            <Input
              value={titleAr}
              onChange={(e) => setTitleAr(e.target.value)}
              placeholder={isAr ? 'مثال: خصم 10% إضافي لجميع الطلاب' : 'Arabic title'}
            />
          </div>

          {/* Description */}
          <div className="sm:col-span-2">
            <label className="font-semibold block mb-1">
              {isAr ? 'تفاصيل وشروط الاستفادة من العرض *' : 'Offer Description & Details *'}
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={isAr ? 'اكتب تفاصيل وشروط الاستفادة…' : 'Provide full offer details…'}
              rows={3}
              className="w-full rounded-xl border border-border-strong bg-surface-primary p-3 text-xs text-text-primary focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              required
            />
          </div>

          {/* Benefit Model */}
          <div>
            <label className="font-semibold block mb-1">
              {isAr ? 'نموذج المنفعة / الخصم *' : 'Benefit Model *'}
            </label>
            <NativeSelect
              value={benefitModel}
              onChange={(e) => setBenefitModel(e.target.value as PartnerBenefitModel)}
              required
            >
              <option value="PERCENTAGE">{isAr ? 'نسبة مئوية (%)' : 'Percentage (%)'}</option>
              <option value="FIXED_AMOUNT">{isAr ? 'مبلغ مالي ثابت (Fixed Amount)' : 'Fixed Amount'}</option>
              <option value="NON_MONETARY">{isAr ? 'منفعة غير مالية (Non-Monetary)' : 'Non-Monetary'}</option>
            </NativeSelect>
          </div>

          {/* Benefit Value */}
          {benefitModel !== 'NON_MONETARY' && (
            <div>
              <label className="font-semibold block mb-1">
                {benefitModel === 'PERCENTAGE'
                  ? isAr
                    ? 'نسبة الخصم (%) *'
                    : 'Discount Percentage (%) *'
                  : isAr
                  ? 'قيمة المبلغ الخصم/المنفعة *'
                  : 'Benefit Value Amount *'}
              </label>
              <Input
                type="number"
                step="any"
                min="0"
                max={benefitModel === 'PERCENTAGE' ? 100 : undefined}
                value={benefitValue}
                onChange={(e) => setBenefitValue(e.target.value ? Number(e.target.value) : '')}
                placeholder={benefitModel === 'PERCENTAGE' ? '10' : '50'}
                required
              />
            </div>
          )}

          {/* Financial Direction */}
          <div className="sm:col-span-2">
            <label className="font-semibold block mb-1">
              {isAr ? 'الاتجاه المالي للتسوية (Financial Direction) *' : 'Financial Settlement Direction *'}
            </label>
            <NativeSelect
              value={financialDirection}
              onChange={(e) => setFinancialDirection(e.target.value as PartnerFinancialDirection)}
              required
            >
              <option value="PARTNER_TO_SCHOOL">
                {isAr
                  ? 'الشريك يدفع للمدرسة عمولة/عمولات (Partner → School)'
                  : 'Partner pays commission/fee to School (Partner → School)'}
              </option>
              <option value="SCHOOL_TO_PARTNER">
                {isAr
                  ? 'المدرسة تدفع للشريك مستحقات (School → Partner)'
                  : 'School pays partner obligation (School → Partner)'}
              </option>
              <option value="NONE">
                {isAr
                  ? 'خصم مباشر للعميل / لا توجد تسوية مالية بين الطرفين'
                  : 'Direct Benefit to User / No Direct School Settlement'}
              </option>
            </NativeSelect>
          </div>

          {/* Valid From */}
          <div>
            <label className="font-semibold block mb-1">
              {isAr ? 'تاريخ بداية العرض *' : 'Valid From Date *'}
            </label>
            <DatePicker value={validFrom} onChange={(val) => setValidFrom(val)} />
          </div>

          {/* Valid Until */}
          <div>
            <label className="font-semibold block mb-1">
              {isAr ? 'تاريخ نهاية العرض *' : 'Valid Until Date *'}
            </label>
            <DatePicker value={validUntil} onChange={(val) => setValidUntil(val)} />
          </div>

          {/* Max Redemptions */}
          <div>
            <label className="font-semibold block mb-1">
              {isAr ? 'الحد الأقصى لمرات الاستخدام (اختياري)' : 'Max Redemptions Limit (Optional)'}
            </label>
            <Input
              type="number"
              min="1"
              value={maxRedemptions}
              onChange={(e) => setMaxRedemptions(e.target.value ? Number(e.target.value) : '')}
              placeholder={isAr ? 'غير محدد' : 'Unlimited'}
            />
          </div>

          {/* Terms & Conditions */}
          <div className="sm:col-span-2">
            <label className="font-semibold block mb-1">
              {isAr ? 'الشروط والأحكام الإضافية' : 'Terms & Conditions (Optional)'}
            </label>
            <textarea
              value={termsConditions}
              onChange={(e) => setTermsConditions(e.target.value)}
              placeholder={isAr ? 'أي أحكام خاصة بالتطبيق…' : 'Optional terms and conditions…'}
              rows={2}
              className="w-full rounded-xl border border-border-strong bg-surface-primary p-3 text-xs text-text-primary focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex justify-end gap-3 pt-4 border-t border-border-light">
          <Button variant="ghost" type="button" onClick={onClose}>
            {isAr ? 'إلغاء' : 'Cancel'}
          </Button>
          <Button variant="primary" type="submit" disabled={isPending}>
            {isPending
              ? isAr
                ? 'جاري الحفظ…'
                : 'Saving…'
              : offerToEdit
              ? isAr
                ? 'حفظ التعديلات'
                : 'Save Changes'
              : isAr
              ? 'إنشاء مسودة العرض'
              : 'Create Draft Offer'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default CreateEditOfferModal;
