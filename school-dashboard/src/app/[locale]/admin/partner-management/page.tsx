'use client';

import React, { useState } from 'react';
import { useLocale } from 'next-intl';
import { Building2, Award, Calculator } from 'lucide-react';
import PartnersList from '@/features/partner-management/components/PartnersList';
import RedemptionsList from '@/features/partner-management/components/RedemptionsList';
import SettlementsList from '@/features/partner-management/components/SettlementsList';

export default function PartnerManagementPage() {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const [activeTab, setActiveTab] = useState<'partners' | 'redemptions' | 'settlements'>('partners');

  return (
    <div className="space-y-6">
      {/* Module Top Navigation Hub Bar */}
      <div className="border-b border-border-light flex items-center gap-4 overflow-x-auto text-xs font-semibold">
        <button
          type="button"
          onClick={() => setActiveTab('partners')}
          className={`pb-3 border-b-2 px-1 transition-colors flex items-center gap-1.5 ${
            activeTab === 'partners'
              ? 'border-primary text-primary font-bold'
              : 'border-transparent text-text-secondary hover:text-text-primary'
          }`}
        >
          <Building2 className="h-4 w-4" />
          <span>{isAr ? 'دليل الشركاء (Partners)' : 'Partners Catalog'}</span>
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
          <Award className="h-4 w-4" />
          <span>{isAr ? 'سجل الاستفادات (Redemptions Log)' : 'Redemptions Log'}</span>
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
          <Calculator className="h-4 w-4" />
          <span>{isAr ? 'التسويات المالية (Settlements)' : 'Financial Settlements'}</span>
        </button>
      </div>

      {/* Main Active Section */}
      <div>
        {activeTab === 'partners' && <PartnersList />}
        {activeTab === 'redemptions' && <RedemptionsList />}
        {activeTab === 'settlements' && <SettlementsList />}
      </div>
    </div>
  );
}
