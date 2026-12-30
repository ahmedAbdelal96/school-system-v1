'use client';

import React, { useCallback, useId, useState } from 'react';
import { useLocale } from 'next-intl';
import { toast } from 'sonner';
import { Award, CheckCircle2, AlertCircle, RefreshCw, User, ShieldCheck, ArrowRight } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import NativeSelect from '@/components/ui/native-select';
import { Modal } from '@/components/ui/modal';
import { useValidateRedemption, useRedeemOffer } from '../hooks/use-partner-management';
import { PartnerAudience, PartnerOffer, PartnerRedemption, RedemptionValidationResult } from '../types/partner-management';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import {
  searchParentOptions,
  searchStudentOptions,
  searchUserOptions,
} from '@/lib/api/entity-lookups';

interface RedemptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  offer: PartnerOffer | null;
}

export function RedemptionModal({ isOpen, onClose, offer }: RedemptionModalProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';
  const modalId = useId();

  const validateMutation = useValidateRedemption();
  const redeemMutation = useRedeemOffer();

  // Wizard Steps: 1 = Form & Validate, 2 = Validation Result, 3 = Confirmed Receipt
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Form state
  const [audience, setAudience] = useState<PartnerAudience>('STUDENT');
  const [subjectId, setSubjectId] = useState('');
  const [grossAmount, setGrossAmount] = useState<number | ''>('');
  const [notes, setNotes] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState('');

  // Beneficiary is picked by server-side search per audience — never a UUID,
  // and never auto-selected: the operator must choose explicitly.
  const [subjectLabel, setSubjectLabel] = useState('');
  const selectedSubjectId = subjectId;
  const loadSubjectOptions = useCallback(
    (search: string) => {
      if (audience === 'STUDENT') return searchStudentOptions(search, isAr);
      if (audience === 'PARENT') return searchParentOptions(search, isAr);
      return searchUserOptions(search, isAr);
    },
    [audience, isAr],
  );

  // Results
  const [validationResult, setValidationResult] = useState<RedemptionValidationResult | null>(null);
  const [confirmedReceipt, setConfirmedReceipt] = useState<PartnerRedemption | null>(null);
  const validationEligible = validationResult
    ? validationResult.eligible ?? validationResult.valid
    : false;

  if (!offer) return null;

  const handleClose = () => {
    setStep(1);
    setValidationResult(null);
    setConfirmedReceipt(null);
    setSubjectId('');
    setSubjectLabel('');
    setGrossAmount('');
    setNotes('');
    setIdempotencyKey('');
    onClose();
  };

  const handleValidate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubjectId) {
      toast.error(isAr ? 'يرجى اختيار مستفيد الاستفادة' : 'Please select subject');
      return;
    }

    const requestIdempotencyKey =
      idempotencyKey || `redemption_${modalId}_${audience}_${selectedSubjectId}_${grossAmount}`;
    if (!idempotencyKey) setIdempotencyKey(requestIdempotencyKey);

    try {
      const res = await validateMutation.mutateAsync({
        offerId: offer.id,
        payload: {
          audience,
          subjectId: selectedSubjectId,
          idempotencyKey: requestIdempotencyKey,
          grossAmount: grossAmount !== '' ? Number(grossAmount) : undefined,
          notes: notes.trim() || undefined,
        },
      });

      setValidationResult(res);
      setStep(2);
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      const errorStr = Array.isArray(msg) ? msg.join(', ') : msg;
      toast.error(errorStr || (isAr ? 'فشل التحقق من أهلية الاستفادة' : 'Validation failed'));
    }
  };

  const handleConfirmRedeem = async () => {
    const requestIdempotencyKey =
      idempotencyKey || `redemption_${modalId}_${audience}_${selectedSubjectId}_${grossAmount}`;
    if (!idempotencyKey) setIdempotencyKey(requestIdempotencyKey);

    try {
      const res = await redeemMutation.mutateAsync({
        offerId: offer.id,
        payload: {
          audience,
          subjectId: selectedSubjectId,
          idempotencyKey: requestIdempotencyKey,
          grossAmount: grossAmount !== '' ? Number(grossAmount) : undefined,
          notes: notes.trim() || undefined,
        },
      });

      setConfirmedReceipt(res);
      setStep(3);
      toast.success(isAr ? 'تم تسجيل وتأكيد الاستفادة بنجاح' : 'Redemption confirmed successfully');
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      const errorStr = Array.isArray(msg) ? msg.join(', ') : msg;
      toast.error(errorStr || (isAr ? 'فشل تأكيد الاستفادة' : 'Redemption failed'));
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} className="max-w-lg p-6">
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border-light pb-3">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-emerald-600" />
            <h3 className="text-lg font-bold text-text-primary">
              {isAr ? 'تسجيل الاستفادة من العرض (Redemption)' : 'Offer Redemption Operation'}
            </h3>
          </div>
        </div>

        {/* Offer Summary Banner */}
        <div className="p-3 rounded-xl bg-surface-tertiary border border-border-light text-xs space-y-1">
          <p className="font-bold text-text-primary">{offer.title}</p>
          <p className="text-text-secondary">{offer.description}</p>
        </div>

        {/* Step 1: Input Form & Validate */}
        {step === 1 && (
          <form onSubmit={handleValidate} className="space-y-4 text-xs">
            {/* Audience */}
            <div>
              <label className="font-semibold block mb-1">
                {isAr ? 'فئة المستفيد (Audience) *' : 'Target Audience *'}
              </label>
              <NativeSelect
                value={audience}
                onChange={(e) => {
                  setAudience(e.target.value as PartnerAudience);
                  setSubjectId('');
                  setSubjectLabel('');
                }}
                required
              >
                <option value="STUDENT">{isAr ? 'طالب (Student)' : 'Student'}</option>
                <option value="PARENT">{isAr ? 'ولي أمر (Parent)' : 'Parent'}</option>
                <option value="STAFF">{isAr ? 'موظف/معلم (Staff)' : 'Staff'}</option>
              </NativeSelect>
            </div>

            {/* Subject Selector */}
            <div>
              <label className="font-semibold block mb-1">
                {isAr ? 'اختر المستفيد *' : 'Select Subject *'}
              </label>
              <AsyncFilterCombobox
                value={selectedSubjectId}
                valueLabel={subjectLabel}
                placeholder={
                  audience === 'STUDENT'
                    ? isAr
                      ? 'اختر الطالب المستفيد'
                      : 'Select the student'
                    : audience === 'PARENT'
                      ? isAr
                        ? 'اختر ولي الأمر المستفيد'
                        : 'Select the parent'
                      : isAr
                        ? 'اختر الموظف المستفيد'
                        : 'Select the staff member'
                }
                searchPlaceholder={
                  audience === 'STUDENT'
                    ? isAr
                      ? 'ابحث بالاسم أو كود الطالب…'
                      : 'Search by name or student code…'
                    : isAr
                      ? 'ابحث بالاسم أو الهاتف أو البريد…'
                      : 'Search by name, phone or email…'
                }
                loadOptions={loadSubjectOptions}
                onChange={(value, option) => {
                  setSubjectId(value);
                  setSubjectLabel(value ? option?.label || '' : '');
                }}
                allowClear
              />
            </div>

            {/* Gross Amount */}
            {offer.benefitModel === 'PERCENTAGE' && (
              <div>
                <label className="font-semibold block mb-1">
                  {isAr ? 'إجمالي قيمة المعاملة (Gross Amount) *' : 'Gross Transaction Amount *'}
                </label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={grossAmount}
                  onChange={(e) => setGrossAmount(e.target.value ? Number(e.target.value) : '')}
                  placeholder="100.00"
                  required
                />
              </div>
            )}

            {/* Notes */}
            <div>
              <label className="font-semibold block mb-1">
                {isAr ? 'ملاحظات إضافية (اختياري)' : 'Notes / Reference (Optional)'}
              </label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={isAr ? 'رقم الإيصال أو الملاحظات' : 'Receipt or reference note'}
              />
            </div>

            {/* Modal Footer */}
            <div className="flex justify-end gap-3 pt-4 border-t border-border-light">
              <Button variant="ghost" type="button" onClick={handleClose}>
                {isAr ? 'إلغاء' : 'Cancel'}
              </Button>
              <Button variant="primary" type="submit" disabled={validateMutation.isPending}>
                {validateMutation.isPending
                  ? isAr
                    ? 'جاري فحص الأهلية…'
                    : 'Validating…'
                  : isAr
                  ? 'فحص الأهلية والخصم'
                  : 'Validate Eligibility'}
              </Button>
            </div>
          </form>
        )}

        {/* Step 2: Validation Result Preview */}
        {step === 2 && validationResult && (
          <div className="space-y-4 text-xs">
            <div
              className={`p-4 rounded-xl border ${
                validationEligible
                  ? 'bg-emerald-50 text-emerald-900 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'bg-red-50 text-red-900 border-red-200 dark:bg-red-950/40 dark:text-red-300'
              } space-y-2`}
            >
              <div className="flex items-center gap-2 font-bold text-sm">
                {validationEligible ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                ) : (
                  <AlertCircle className="h-5 w-5 text-red-600" />
                )}
                <span>
                  {validationEligible
                    ? isAr
                      ? 'مستحق للاستفادة من العرض'
                      : 'Subject Eligible for Offer'
                    : isAr
                    ? 'غير مستحق للاستفادة'
                    : 'Subject Ineligible'}
                </span>
              </div>

              {validationResult.reason && <p>{validationResult.reason}</p>}

              {validationEligible && (
                <div className="pt-2 border-t border-emerald-200/60 space-y-1 font-semibold">
                  <p>
                    {isAr ? 'نموذج المنفعة:' : 'Benefit Model:'} {validationResult.benefitModel}
                  </p>
                  {validationResult.calculatedDiscount !== undefined && (
                    <p className="text-base font-extrabold text-emerald-700 dark:text-emerald-400">
                      {isAr ? 'مقدار الخصم المستحق:' : 'Calculated Discount:'}{' '}
                      {validationResult.calculatedDiscount} {validationResult.currency}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="flex justify-between gap-3 pt-4 border-t border-border-light">
              <Button variant="ghost" type="button" onClick={() => setStep(1)}>
                {isAr ? 'تعديل البيانات' : 'Back to Edit'}
              </Button>
              {validationEligible && (
                <Button
                  variant="primary"
                  type="button"
                  onClick={handleConfirmRedeem}
                  disabled={redeemMutation.isPending}
                >
                  {redeemMutation.isPending
                    ? isAr
                      ? 'جاري التأكيد…'
                      : 'Confirming…'
                    : isAr
                    ? 'تأكيد وحفظ الاستفادة'
                    : 'Confirm & Execute Redemption'}
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Step 3: Confirmed Receipt */}
        {step === 3 && confirmedReceipt && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-300 space-y-3">
              <div className="flex items-center gap-2 font-bold text-base text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-6 w-6" />
                <span>{isAr ? 'تم تسجيل وتوثيق الإيصال بنجاح' : 'Redemption Confirmed Successfully'}</span>
              </div>

              <div className="space-y-1 text-xs border-t border-emerald-200/80 pt-2 font-mono">
                <p>
                  <span className="font-semibold">{isAr ? 'رقم العملية (ID):' : 'Transaction ID:'}</span>{' '}
                  {confirmedReceipt.id}
                </p>
                <p>
                  <span className="font-semibold">{isAr ? 'الحالة:' : 'Status:'}</span>{' '}
                  {confirmedReceipt.status}
                </p>
                <p>
                  <span className="font-semibold">{isAr ? 'التاريخ والوقت:' : 'Redeemed At:'}</span>{' '}
                  {new Date(confirmedReceipt.redeemedAt).toLocaleString(isAr ? 'ar-EG' : 'en-US')}
                </p>
                {confirmedReceipt.benefitAmount !== undefined && (
                  <p className="text-sm font-bold text-emerald-800">
                    <span className="font-semibold">{isAr ? 'المبلغ/المنفعة:' : 'Benefit Amount:'}</span>{' '}
                    {confirmedReceipt.benefitAmount} {confirmedReceipt.currency}
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-end pt-3">
              <Button variant="primary" onClick={handleClose}>
                {isAr ? 'إغلاق الإيصال' : 'Close Receipt'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

export default RedemptionModal;
