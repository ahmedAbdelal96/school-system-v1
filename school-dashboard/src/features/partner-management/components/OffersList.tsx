'use client';

import React, { useState } from 'react';
import { useLocale } from 'next-intl';
import { toast } from 'sonner';
import { Plus, Tag, Calendar, CheckCircle2, ShieldCheck, Play, Pause, Edit3, Award } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import { OfferStatusBadge } from './OfferStatusBadge';
import { FinancialDirectionBadge } from './FinancialDirectionBadge';
import { CreateEditOfferModal } from './CreateEditOfferModal';
import { usePartnerOffers, useTransitionOffer } from '../hooks/use-partner-management';
import { PartnerOffer } from '../types/partner-management';
import { usePartnerPermissions } from '../hooks/use-partner-permissions';

interface OffersListProps {
  partnerId: string;
  onOpenRedemption?: (offer: PartnerOffer) => void;
}

export function OffersList({ partnerId, onOpenRedemption }: OffersListProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const { data: offers = [], isLoading, isError, error } = usePartnerOffers(partnerId);
  const transitionMutation = useTransitionOffer();
  const { hasPermission } = usePartnerPermissions();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [offerToEdit, setOfferToEdit] = useState<PartnerOffer | null>(null);

  const handleTransition = async (id: string, action: 'submit' | 'approve' | 'activate' | 'suspend') => {
    try {
      await transitionMutation.mutateAsync({ id, action });
      toast.success(
        action === 'submit'
          ? isAr
            ? 'تم تقديم العرض للاعتماد'
            : 'Offer submitted for approval'
          : action === 'approve'
          ? isAr
            ? 'تم اعتماد العرض بنجاح'
            : 'Offer approved'
          : action === 'activate'
          ? isAr
            ? 'تم تفعيل العرض بنجاح'
            : 'Offer activated'
          : isAr
          ? 'تم إيقاف العرض مؤقتاً'
          : 'Offer suspended',
      );
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      const errorStr = Array.isArray(msg) ? msg.join(', ') : msg;
      toast.error(errorStr || (isAr ? 'فشل تغيير حالة العرض' : 'Failed to transition offer state'));
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-text-primary">
            {isAr ? 'العروض الفعالة والتجارية' : 'Commercial Partner Offers'}
          </h3>
          <p className="text-xs text-text-secondary">
            {isAr
              ? 'إنشاء وإدارة العروض، نماذج الخصم، ونطاق الاستفادة لطلاب وكادر المدرسة'
              : 'Create and manage commercial offers, discount models, and target audience eligibility'}
          </p>
        </div>

        {hasPermission('partners:offers:manage') && <Button
          variant="primary"
          size="sm"
          onClick={() => {
            setOfferToEdit(null);
            setIsModalOpen(true);
          }}
          startIcon={<Plus className="h-4 w-4" />}
        >
          {isAr ? 'إنشاء عرض جديد' : 'Create Offer'}
        </Button>}
      </div>

      {/* Offers Table */}
      <div className="rounded-2xl border border-border-strong bg-surface-primary shadow-theme-xs overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-xs text-text-secondary space-y-2">
            <div className="h-5 w-32 bg-surface-tertiary rounded animate-pulse mx-auto" />
            <p>{isAr ? 'جاري تحميل العروض…' : 'Loading offers…'}</p>
          </div>
        ) : isError ? (
          <div className="p-8 text-center text-xs text-red-600">
            <p>{(error as any)?.response?.data?.message || (isAr ? 'حدث خطأ أثناء تحميل العروض' : 'Error loading offers')}</p>
          </div>
        ) : offers.length === 0 ? (
          <div className="p-8 text-center text-xs text-text-secondary space-y-3">
            <Tag className="h-8 w-8 text-text-secondary mx-auto opacity-40" />
            <p className="font-bold text-text-primary">{isAr ? 'لا توجد عروض مضافة لهذا الشريك' : 'No offers for this partner'}</p>
          {hasPermission('partners:offers:manage') && <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setOfferToEdit(null);
                setIsModalOpen(true);
              }}
            >
              {isAr ? 'إنشاء أول عرض' : 'Create First Offer'}
          </Button>}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-surface-tertiary border-b border-border-light text-text-secondary font-semibold">
                <tr>
                  <th className="px-4 py-3 text-start">{isAr ? 'عنوان العرض' : 'Offer Title'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'نوع الخصم/المنفعة' : 'Benefit Model'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'الاتجاه المالي' : 'Financial Direction'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'فترة الصلاحية' : 'Validity Period'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'الاستخدامات' : 'Redemptions'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'الإجراءات والاعتماد' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-light text-text-primary">
                {offers.map((offer) => (
                  <tr key={offer.id} className="hover:bg-surface-tertiary/50 transition-colors">
                    <td className="px-4 py-3 font-bold">
                      <div className="space-y-0.5">
                        <p>{isAr && offer.titleAr ? offer.titleAr : offer.title}</p>
                        <p className="text-[11px] font-normal text-text-secondary line-clamp-1">
                          {offer.description}
                        </p>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-semibold">
                      {offer.benefitModel === 'PERCENTAGE'
                        ? `${offer.benefitValue}% ${isAr ? 'خصم' : 'Discount'}`
                        : offer.benefitModel === 'FIXED_AMOUNT'
                        ? `${offer.benefitValue} ${isAr ? 'مبلغ ثابت' : 'Fixed'}`
                        : isAr
                        ? 'غير مالي'
                        : 'Non-monetary'}
                    </td>
                    <td className="px-4 py-3">
                      <FinancialDirectionBadge direction={offer.financialDirection} />
                    </td>
                    <td className="px-4 py-3 text-text-secondary">
                      <div className="flex items-center gap-1 text-[11px]">
                        <Calendar className="h-3 w-3" />
                        <span>
                          {new Date(offer.validFrom).toLocaleDateString(isAr ? 'ar-EG' : 'en-US')} -{' '}
                          {new Date(offer.validUntil).toLocaleDateString(isAr ? 'ar-EG' : 'en-US')}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <OfferStatusBadge status={offer.status} />
                    </td>
                    <td className="px-4 py-3 font-medium">
                      {offer.currentRedemptions || 0}{' '}
                      {offer.maxRedemptions ? `/ ${offer.maxRedemptions}` : ''}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {/* Draft actions */}
                        {offer.status === 'DRAFT' && hasPermission('partners:offers:manage') && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setOfferToEdit(offer);
                                setIsModalOpen(true);
                              }}
                              className="px-2 py-1 rounded bg-surface-tertiary hover:bg-surface-secondary text-[11px] font-semibold text-text-primary transition-colors flex items-center gap-1"
                            >
                              <Edit3 className="h-3 w-3" />
                              <span>{isAr ? 'تعديل' : 'Edit'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleTransition(offer.id, 'submit')}
                              disabled={transitionMutation.isPending}
                              className="px-2 py-1 rounded bg-blue-50 text-blue-700 hover:bg-blue-100 text-[11px] font-bold transition-colors flex items-center gap-1"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              <span>{isAr ? 'تقديم للاعتماد' : 'Submit'}</span>
                            </button>
                          </>
                        )}

                        {/* Pending Approval actions */}
                        {offer.status === 'PENDING_APPROVAL' && hasPermission('partners:offers:approve') && (
                          <button
                            type="button"
                            onClick={() => handleTransition(offer.id, 'approve')}
                            disabled={transitionMutation.isPending}
                            className="px-2 py-1 rounded bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-[11px] font-bold transition-colors flex items-center gap-1"
                          >
                            <ShieldCheck className="h-3 w-3" />
                            <span>{isAr ? 'اعتماد العرض' : 'Approve'}</span>
                          </button>
                        )}

                        {/* Approved actions */}
                        {offer.status === 'APPROVED' && hasPermission('partners:offers:approve') && (
                          <button
                            type="button"
                            onClick={() => handleTransition(offer.id, 'activate')}
                            disabled={transitionMutation.isPending}
                            className="px-2 py-1 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-[11px] font-bold transition-colors flex items-center gap-1"
                          >
                            <Play className="h-3 w-3" />
                            <span>{isAr ? 'تفعيل العرض' : 'Activate'}</span>
                          </button>
                        )}

                        {/* Active actions */}
                        {offer.status === 'ACTIVE' && (
                          <>
                            {onOpenRedemption && hasPermission('partners:redemptions:validate') && (
                              <button
                                type="button"
                                onClick={() => onOpenRedemption(offer)}
                                className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors flex items-center gap-1"
                              >
                                <Award className="h-3 w-3" />
                                <span>{isAr ? 'تسجيل استخدام' : 'Redeem'}</span>
                              </button>
                            )}
                            {hasPermission('partners:offers:manage') && <button
                              type="button"
                              onClick={() => handleTransition(offer.id, 'suspend')}
                              disabled={transitionMutation.isPending}
                              className="px-2 py-1 rounded bg-orange-50 text-orange-700 hover:bg-orange-100 text-[11px] font-bold transition-colors flex items-center gap-1"
                            >
                              <Pause className="h-3 w-3" />
                              <span>{isAr ? 'إيقاف مؤقت' : 'Suspend'}</span>
                            </button>}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal */}
      <CreateEditOfferModal
        key={`${isModalOpen ? 'open' : 'closed'}-${offerToEdit?.id ?? 'new'}`}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        partnerId={partnerId}
        offerToEdit={offerToEdit}
      />
    </div>
  );
}

export default OffersList;
