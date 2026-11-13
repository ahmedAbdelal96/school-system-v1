'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import Input from '@/components/ui/input';
import { Building2, Mail, Phone, Globe, MapPin } from 'lucide-react';

interface SetupStepIdentityProps {
  values: Record<string, any>;
  onChange: (key: string, value: string) => void;
  errors: Record<string, string>;
}

export default function SetupStepIdentity({
  values,
  onChange,
  errors,
}: SetupStepIdentityProps) {
  const t = useTranslations('schoolSetup');

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-bold text-text-primary">{t('steps.identity')}</h3>
        <p className="text-sm text-text-secondary mt-1">{t('stepDesc.identity')}</p>
      </div>

      {/* Group 1: Basic School Information */}
      <div className="rounded-xl border border-border-strong bg-surface-primary p-4 md:p-5 space-y-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-text-secondary flex items-center gap-2">
          <Building2 className="h-4 w-4 text-primary" />
          School Names
        </h4>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-primary">
              {t('fields.name')} <span className="text-error-500">*</span>
            </label>
            <Input
              value={values.name || ''}
              onChange={(e) => onChange('name', e.target.value)}
              placeholder="e.g. Al-Amal International School"
              error={errors.name}
              required
            />
            {errors.name && <p className="mt-1 text-xs text-error-500">{errors.name}</p>}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-primary">
              {t('fields.nameAr')}
            </label>
            <Input
              value={values.nameAr || ''}
              onChange={(e) => onChange('nameAr', e.target.value)}
              placeholder="مثال: مدرسة الأمل الدولية"
              dir="rtl"
            />
          </div>
        </div>
      </div>

      {/* Group 2: Contact Information */}
      <div className="rounded-xl border border-border-strong bg-surface-primary p-4 md:p-5 space-y-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-text-secondary flex items-center gap-2">
          <Mail className="h-4 w-4 text-primary" />
          Contact & Location
        </h4>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-primary">
              {t('fields.phone')}
            </label>
            <div className="relative">
              <Input
                value={values.phone || ''}
                onChange={(e) => onChange('phone', e.target.value)}
                placeholder="+20 100 000 0000"
                type="tel"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-primary">
              {t('fields.email')}
            </label>
            <Input
              value={values.email || ''}
              onChange={(e) => onChange('email', e.target.value)}
              placeholder="info@school.edu"
              type="email"
              error={errors.email}
            />
            {errors.email && <p className="mt-1 text-xs text-error-500">{errors.email}</p>}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-primary">
              {t('fields.website')}
            </label>
            <Input
              value={values.website || ''}
              onChange={(e) => onChange('website', e.target.value)}
              placeholder="https://www.school.edu"
              type="url"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-primary">
              {t('fields.address')}
            </label>
            <Input
              value={values.address || ''}
              onChange={(e) => onChange('address', e.target.value)}
              placeholder="Cairo, Egypt"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
