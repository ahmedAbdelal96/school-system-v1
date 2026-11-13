'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  CalendarCheck,
  BookOpen,
  GraduationCap,
  Library,
  Bus,
  Trophy,
  Coffee,
  MessageSquare,
  Sliders,
} from 'lucide-react';

interface SetupStepModulesProps {
  values: Record<string, any>;
  onChange: (key: string, value: string) => void;
  onApplyPreset: (presetValues: Record<string, string>) => void;
}

const MODULE_LIST = [
  { key: 'enableAttendance', icon: CalendarCheck, tag: 'tagRequired' },
  { key: 'enableChat', icon: MessageSquare, tag: 'tagRecommended' },
  { key: 'enableHomework', icon: BookOpen, tag: 'tagRecommended' },
  { key: 'enableExams', icon: GraduationCap, tag: 'tagRecommended' },
  { key: 'enableActivities', icon: Trophy, tag: 'tagOptional' },
  { key: 'enableCafeteria', icon: Coffee, tag: 'tagOptional' },
  { key: 'enableTransport', icon: Bus, tag: 'tagOptional' },
  { key: 'enableLibrary', icon: Library, tag: 'tagOptional' },
];

export default function SetupStepModules({
  values,
  onChange,
  onApplyPreset,
}: SetupStepModulesProps) {
  const t = useTranslations('schoolSetup');
  const [activePreset, setActivePreset] = useState<string>('presetCustom');

  const applyPreset = (presetName: string) => {
    setActivePreset(presetName);
    let preset: Record<string, string> = {};

    if (presetName === 'presetBasic') {
      preset = {
        enableAttendance: 'true',
        enableChat: 'true',
        enableHomework: 'false',
        enableExams: 'false',
        enableActivities: 'false',
        enableCafeteria: 'false',
        enableTransport: 'false',
        enableLibrary: 'false',
      };
    } else if (presetName === 'presetNursery') {
      preset = {
        enableAttendance: 'true',
        enableChat: 'true',
        enableHomework: 'false',
        enableExams: 'false',
        enableActivities: 'true',
        enableCafeteria: 'true',
        enableTransport: 'true',
        enableLibrary: 'false',
      };
    } else if (presetName === 'presetFull') {
      preset = {
        enableAttendance: 'true',
        enableChat: 'true',
        enableHomework: 'true',
        enableExams: 'true',
        enableActivities: 'true',
        enableCafeteria: 'true',
        enableTransport: 'true',
        enableLibrary: 'true',
      };
    }

    if (Object.keys(preset).length > 0) {
      onApplyPreset(preset);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-bold text-text-primary">{t('steps.modules')}</h3>
        <p className="text-sm text-text-secondary mt-1">{t('stepDesc.modules')}</p>
      </div>

      {/* Preset Selector */}
      <div className="rounded-xl border border-border-strong bg-surface-primary p-4 md:p-5 space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-text-secondary flex items-center gap-2">
          <Sliders className="h-4 w-4 text-primary" />
          {t('modules.presets')}
        </h4>

        <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-4">
          {[
            { id: 'presetBasic', labelKey: 'presetBasic' },
            { id: 'presetNursery', labelKey: 'presetNursery' },
            { id: 'presetFull', labelKey: 'presetFull' },
            { id: 'presetCustom', labelKey: 'presetCustom' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => applyPreset(item.id)}
              className={`rounded-xl border p-3 text-xs font-semibold text-start transition-all ${
                activePreset === item.id
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border-strong bg-surface-primary text-text-secondary hover:border-border-light'
              }`}
            >
              {t(`modules.${item.labelKey}`)}
            </button>
          ))}
        </div>
      </div>

      {/* Modules Grid */}
      <div className="grid gap-3 sm:grid-cols-2">
        {MODULE_LIST.map((mod) => {
          const Icon = mod.icon;
          const isEnabled = values[mod.key] !== 'false';
          const isRequired = mod.tag === 'tagRequired';

          return (
            <label
              key={mod.key}
              className={`flex items-center justify-between rounded-xl border p-4 cursor-pointer transition-all ${
                isEnabled
                  ? 'border-primary/40 bg-primary/5'
                  : 'border-border-strong bg-surface-primary hover:border-border-light'
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    isEnabled
                      ? 'bg-primary text-white'
                      : 'bg-surface-tertiary text-text-secondary'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-text-primary">
                      {t(`modules.${mod.key}`)}
                    </span>
                    <span
                      className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded ${
                        mod.tag === 'tagRequired'
                          ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                          : mod.tag === 'tagRecommended'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-surface-tertiary text-text-secondary border border-border-light'
                      }`}
                    >
                      {t(`modules.${mod.tag}`)}
                    </span>
                  </div>
                </div>
              </div>

              <input
                type="checkbox"
                checked={isEnabled}
                disabled={isRequired}
                onChange={(e) => {
                  setActivePreset('presetCustom');
                  onChange(mod.key, String(e.target.checked));
                }}
                className="h-5 w-5 rounded border-border-strong text-primary focus:ring-primary/20 cursor-pointer disabled:opacity-50"
              />
            </label>
          );
        })}
      </div>
    </div>
  );
}
