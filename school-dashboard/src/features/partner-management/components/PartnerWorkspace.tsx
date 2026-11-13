'use client';

import React, { useState } from 'react';
import { useLocale } from 'next-intl';
import { toast } from 'sonner';
import { Link } from '@/i18n/navigation';
import {
  ArrowRight,
  ArrowLeft,
  Building2,
  Phone,
  Mail,
  Globe,
  MapPin,
  Calendar,
  CheckCircle2,
  ShieldCheck,
  Play,
  Pause,
  XCircle,
  Award,
  Tag,
  Calculator,
  FileText,
  Clock,
} from 'lucide-react';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { PartnerStatusBadge } from './PartnerStatusBadge';
import { OffersList } from './OffersList';
import { PartnerDocumentsTab } from './PartnerDocumentsTab';
import { PartnerHistoryTimeline } from './PartnerHistoryTimeline';
import { RedemptionsList } from './RedemptionsList';
import { SettlementsList } from './SettlementsList';
import { RedemptionModal } from './RedemptionModal';
import { usePartner, useTransitionPartner } from '../hooks/use-partner-management';
import { usePartnerPermissions } from '../hooks/use-partner-permissions';
import { PartnerOffer } from '../types/partner-management';

interface PartnerWorkspaceProps {
  id: string;
}

export function PartnerWorkspace({ id }: PartnerWorkspaceProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const { data: partner, isLoading, isError, error } = usePartner(id);
  const transitionMutation = useTransitionPartner();
  const { hasPermission } = usePartnerPermissions();

  const [activeTab, setActiveTab] = useState<'overview' | 'offers' | 'redemptions' | 'settlements' | 'documents' | 'history'>(
    'overview',
  );

  // Transition Reason Modal State
  const [transitionAction, setTransitionAction] = useState<'submit' | 'approve' | 'activate' | 'suspend' | 'close' | null>(null);
  const [transitionReason, setTransitionReason] = useState('');

  // Redemption Modal State
  const [selectedOfferForRedemption, setSelectedOfferForRedemption] = useState<PartnerOffer | null>(null);

  if (isLoading) {
    return (
      <div className="p-12 text-center text-xs text-text-secondary space-y-3">
        <div className="h-6 w-48 bg-surface-tertiary rounded animate-pulse mx-auto" />
        <p>{isAr ? 'جاري تحميل مساحة عمل الشريك…' : 'Loading partner workspace…'}</p>
      </div>
    );
  }

  if (isError || !partner) {
    return (
      <div className="p-12 text-center text-xs text-red-600 space-y-3 bg-surface-primary border border-border-strong rounded-2xl">
        <p className="font-semibold">
          {(error as any)?.response?.data?.message || (isAr ? 'لم يتم العثور على الشريك المطلوب' : 'Partner not found')}
        </p>
        <Link href="/admin/partner-management">
          <Button variant="outline" size="sm">
            {isAr ? 'العودة لقائمة الشركاء' : 'Back to Partners'}
          </Button>
        </Link>
      </div>
    );
  }

  const BackIcon = isAr ? ArrowRight : ArrowLeft;
  const status = partner.status;

  const handleTransitionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transitionAction) return;

    try {
      await transitionMutation.mutateAsync({
        id,
        action: transitionAction,
        payload: { reason: transitionReason.trim() || undefined },
      });

      toast.success(
        transitionAction === 'submit'
          ? isAr
            ? 'تم تقديم الشريك بنجاح'
            : 'Partner submitted for approval'
          : transitionAction === 'approve'
          ? isAr
            ? 'تم اعتماد الشريك بنجاح'
            : 'Partner approved'
          : transitionAction === 'activate'
          ? isAr
            ? 'تم تفعيل الشريك بنجاح'
            : 'Partner activated'
          : transitionAction === 'suspend'
          ? isAr
            ? 'تم إيقاف الشريك مؤقتاً'
            : 'Partner suspended'
          : isAr
          ? 'تم إغلاق ملف الشريك'
          : 'Partner closed',
      );
      setTransitionAction(null);
      setTransitionReason('');
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      const errorStr = Array.isArray(msg) ? msg.join(', ') : msg;
      toast.error(errorStr || (isAr ? 'فشل تغيير حالة الشريك' : 'Transition failed'));
    }
  };

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Link
        href="/admin/partner-management"
        className="inline-flex items-center gap-2 text-xs font-semibold text-text-secondary hover:text-text-primary transition-colors"
      >
        <BackIcon className="h-4 w-4" />
        <span>{isAr ? 'العودة إلى قائمة الشركاء' : 'Back to Partners List'}</span>
      </Link>

      {/* Header Workspace Card */}
      <div className="rounded-2xl border border-border-strong bg-surface-primary p-6 shadow-theme-xs space-y-6">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-border-light pb-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <PartnerStatusBadge status={partner.status} />
              <span className="text-xs text-text-secondary font-medium">
                {isAr ? 'النشاط:' : 'Type:'} {partner.businessType}
              </span>
              <span className="font-mono text-xs text-text-secondary ms-auto">
                #{partner.id.slice(0, 8)}
              </span>
            </div>

            <h1 className="text-2xl font-bold text-text-primary tracking-tight flex items-center gap-2">
              <Building2 className="h-6 w-6 text-primary" />
              <span>{partner.displayName || partner.businessName}</span>
            </h1>

            {partner.legalName && partner.legalName !== partner.businessName && (
              <p className="text-xs text-text-secondary font-medium">
                {isAr ? 'الاسم القانوني:' : 'Legal Name:'} {partner.legalName}
              </p>
            )}
          </div>

          {/* Lifecycle Action Controls */}
          <div className="flex items-center gap-2 flex-wrap">
            {status === 'PROSPECT' && hasPermission('partners:manage') && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setTransitionAction('submit');
                  setTransitionReason('');
                }}
                startIcon={<CheckCircle2 className="h-4 w-4" />}
              >
                {isAr ? 'تقديم للاعتماد' : 'Submit Partner'}
              </Button>
            )}

            {(status === 'SUBMITTED' || status === 'PENDING_APPROVAL') &&
              hasPermission('partners:approve') && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setTransitionAction('approve');
                  setTransitionReason('');
                }}
                startIcon={<ShieldCheck className="h-4 w-4" />}
              >
                {isAr ? 'اعتماد الشريك' : 'Approve Partner'}
              </Button>
            )}

            {(status === 'APPROVED' || status === 'ONBOARDING') &&
              hasPermission('partners:manage') && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setTransitionAction('activate');
                  setTransitionReason('');
                }}
                startIcon={<Play className="h-4 w-4" />}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {isAr ? 'تفعيل الشريك' : 'Activate Partner'}
              </Button>
            )}

            {(status === 'ACTIVATED' || status === 'ACTIVE') &&
              hasPermission('partners:manage') && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setTransitionAction('suspend');
                  setTransitionReason('');
                }}
                startIcon={<Pause className="h-4 w-4" />}
                className="text-orange-600 border-orange-200 hover:bg-orange-50"
              >
                {isAr ? 'إيقاف مؤقت' : 'Suspend Partner'}
              </Button>
            )}

            {status !== 'CLOSED' && hasPermission('partners:manage') && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setTransitionAction('close');
                  setTransitionReason('');
                }}
                startIcon={<XCircle className="h-4 w-4" />}
                className="text-red-600 hover:bg-red-50"
              >
                {isAr ? 'إغلاق الشريك' : 'Close Partner'}
              </Button>
            )}
          </div>
        </div>

        {/* Contact Info Pills */}
        <div className="flex items-center gap-6 text-xs text-text-secondary flex-wrap">
          {partner.primaryContactName && (
            <div className="flex items-center gap-1.5 font-medium text-text-primary">
              <Building2 className="h-4 w-4 text-primary" />
              <span>{partner.primaryContactName}</span>
            </div>
          )}
          {partner.contactPhone && (
            <div className="flex items-center gap-1.5">
              <Phone className="h-4 w-4" />
              <span>{partner.contactPhone}</span>
            </div>
          )}
          {partner.contactEmail && (
            <div className="flex items-center gap-1.5">
              <Mail className="h-4 w-4" />
              <span>{partner.contactEmail}</span>
            </div>
          )}
          {partner.website && (
            <a
              href={partner.website}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-primary hover:underline"
            >
              <Globe className="h-4 w-4" />
              <span>{partner.website}</span>
            </a>
          )}
        </div>
      </div>

      {/* Tabs Navigation Bar */}
      <div className="border-b border-border-light flex items-center gap-4 overflow-x-auto text-xs font-semibold">
        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className={`pb-3 border-b-2 px-1 transition-colors ${
            activeTab === 'overview'
              ? 'border-primary text-primary font-bold'
              : 'border-transparent text-text-secondary hover:text-text-primary'
          }`}
        >
          {isAr ? 'نظرة عامة (Overview)' : 'Overview'}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('offers')}
          className={`pb-3 border-b-2 px-1 transition-colors flex items-center gap-1.5 ${
            activeTab === 'offers'
              ? 'border-primary text-primary font-bold'
              : 'border-transparent text-text-secondary hover:text-text-primary'
          }`}
        >
          <Tag className="h-3.5 w-3.5" />
          <span>{isAr ? 'العروض (Offers)' : 'Offers'}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('redemptions')}
          className={`pb-3 border-b-2 px-1 transition-colors flex items-center gap-1.5 ${
            activeTab === 'redemptions'
              ? 'border-primary text-primary font-bold'
              : 'border-transparent text-text-secondary hover:text-text-primary'
          }`}
        >
          <Award className="h-3.5 w-3.5" />
          <span>{isAr ? 'الاستفادات (Redemptions)' : 'Redemptions'}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('settlements')}
          className={`pb-3 border-b-2 px-1 transition-colors flex items-center gap-1.5 ${
            activeTab === 'settlements'
              ? 'border-primary text-primary font-bold'
              : 'border-transparent text-text-secondary hover:text-text-primary'
          }`}
        >
          <Calculator className="h-3.5 w-3.5" />
          <span>{isAr ? 'التسويات (Settlements)' : 'Settlements'}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('documents')}
          className={`pb-3 border-b-2 px-1 transition-colors flex items-center gap-1.5 ${
            activeTab === 'documents'
              ? 'border-primary text-primary font-bold'
              : 'border-transparent text-text-secondary hover:text-text-primary'
          }`}
        >
          <FileText className="h-3.5 w-3.5" />
          <span>{isAr ? 'المستندات والعقود' : 'Documents'}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`pb-3 border-b-2 px-1 transition-colors flex items-center gap-1.5 ${
            activeTab === 'history'
              ? 'border-primary text-primary font-bold'
              : 'border-transparent text-text-secondary hover:text-text-primary'
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          <span>{isAr ? 'سجل العمليات' : 'History Log'}</span>
        </button>
      </div>

      {/* Tab Contents */}
      <div className="pt-2">
        {activeTab === 'overview' && (
          <div className="rounded-2xl border border-border-strong bg-surface-primary p-6 shadow-theme-xs space-y-4 text-xs">
            <h3 className="text-sm font-bold text-text-primary border-b border-border-light pb-3">
              {isAr ? 'تفاصيل ومعلومات الشريك التجارية' : 'Partner Profile Summary'}
            </h3>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <span className="font-semibold block text-text-secondary mb-1">
                  {isAr ? 'الوصف ونبذة الشراكة:' : 'Description:'}
                </span>
                <p className="text-text-primary leading-relaxed bg-surface-tertiary p-3 rounded-xl border border-border-light">
                  {partner.description || (isAr ? 'لا يوجد وصف مضاف.' : 'No description provided.')}
                </p>
              </div>

              <div>
                <span className="font-semibold block text-text-secondary mb-1">
                  {isAr ? 'العنوان والفرع الرئيسي:' : 'Address:'}
                </span>
                <p className="text-text-primary leading-relaxed bg-surface-tertiary p-3 rounded-xl border border-border-light flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-primary shrink-0" />
                  <span>{partner.address || (isAr ? 'غير محدد' : 'Unspecified')}</span>
                </p>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'offers' && (
          <OffersList
            partnerId={id}
            onOpenRedemption={(offer) => setSelectedOfferForRedemption(offer)}
          />
        )}

        {activeTab === 'redemptions' && <RedemptionsList />}

        {activeTab === 'settlements' && <SettlementsList />}

        {activeTab === 'documents' && hasPermission('partners:documents:view') && (
          <PartnerDocumentsTab partnerId={id} />
        )}

        {activeTab === 'history' && <PartnerHistoryTimeline partnerId={id} />}
      </div>

      {/* Transition Reason Modal */}
      {transitionAction && (
        <Modal isOpen={Boolean(transitionAction)} onClose={() => setTransitionAction(null)} className="max-w-md p-6">
          <form onSubmit={handleTransitionSubmit} className="space-y-4 text-xs">
            <h3 className="text-base font-bold text-text-primary border-b border-border-light pb-2">
              {isAr ? 'تأكيد تغيير حالة الشريك' : 'Confirm Partner Status Transition'}
            </h3>

            <div>
              <label className="font-semibold block mb-1">
                {isAr ? 'سبب أو ملاحظات القرار (اختياري)' : 'Transition Reason / Notes (Optional)'}
              </label>
              <Input
                value={transitionReason}
                onChange={(e) => setTransitionReason(e.target.value)}
                placeholder={isAr ? 'اكتب سبب تغيير الحالة…' : 'Enter reason or decision notes…'}
              />
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-border-light">
              <Button variant="ghost" type="button" onClick={() => setTransitionAction(null)}>
                {isAr ? 'إلغاء' : 'Cancel'}
              </Button>
              <Button variant="primary" type="submit" disabled={transitionMutation.isPending}>
                {transitionMutation.isPending
                  ? isAr
                    ? 'جاري التنفيذ…'
                    : 'Updating…'
                  : isAr
                  ? 'تأكيد التغيير'
                  : 'Confirm Action'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Redemption Execution Modal */}
      {selectedOfferForRedemption && (
        <RedemptionModal
          isOpen={Boolean(selectedOfferForRedemption)}
          onClose={() => setSelectedOfferForRedemption(null)}
          offer={selectedOfferForRedemption}
        />
      )}
    </div>
  );
}

export default PartnerWorkspace;
