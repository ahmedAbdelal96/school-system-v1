'use client';

import React from 'react';
import { Link } from '@/i18n/navigation';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface ActionItem {
  label: string;
  href?: string;
  onClick?: () => void;
  variant?: 'default' | 'outline' | 'secondary';
  icon?: React.ReactNode;
  hotkey?: string;
  disabled?: boolean;
}

export interface ActionToolbarProps {
  title?: string;
  subtitle?: string;
  actions?: ActionItem[];
  searchAction?: {
    placeholder?: string;
    onTrigger?: () => void;
    shortcut?: string;
  };
  className?: string;
}

export function ActionToolbar({
  title,
  subtitle,
  actions = [],
  searchAction,
  className = '',
}: ActionToolbarProps) {
  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${className}`}
    >
      {/* Title / Context */}
      {(title || subtitle) && (
        <div className="space-y-0.5">
          {title && (
            <h2 className="text-xl font-extrabold text-text-primary">{title}</h2>
          )}
          {subtitle && (
            <p className="text-theme-xs text-text-muted">{subtitle}</p>
          )}
        </div>
      )}

      {/* Actions and Search Trigger */}
      <div className="flex flex-wrap items-center gap-2">
        {searchAction && (
          <button
            type="button"
            onClick={searchAction.onTrigger}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-border-light bg-surface-secondary text-xs text-text-muted hover:border-border-strong hover:text-text-primary transition-colors cursor-pointer"
          >
            <Search className="h-3.5 w-3.5" />
            <span>{searchAction.placeholder || 'Search...'}</span>
            <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded bg-surface-tertiary px-1.5 py-0.5 text-[10px] font-semibold text-text-secondary border border-border-light">
              {searchAction.shortcut || 'Ctrl+K'}
            </kbd>
          </button>
        )}

        {actions.map((action, idx) => {
          const btn = (
            <Button
              key={idx}
              size="sm"
              variant={action.variant || (idx === actions.length - 1 ? 'default' : 'outline')}
              startIcon={action.icon}
              onClick={action.onClick}
              disabled={action.disabled}
              className="text-xs font-semibold"
            >
              <span>{action.label}</span>
              {action.hotkey && (
                <kbd className="ms-1.5 hidden lg:inline-flex rounded bg-black/10 dark:bg-white/10 px-1 text-[10px]">
                  {action.hotkey}
                </kbd>
              )}
            </Button>
          );

          if (action.href) {
            return (
              <Link key={idx} href={action.href}>
                {btn}
              </Link>
            );
          }

          return btn;
        })}
      </div>
    </div>
  );
}

export default ActionToolbar;
