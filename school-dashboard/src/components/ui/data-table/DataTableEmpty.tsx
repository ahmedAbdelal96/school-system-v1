/**
 * DataTable Empty State Component
 * 
 * Displays when table has no data to show.
 * Supports custom icon, title, description, and action button.
 * 
 * @author Senior Development Team
 */

'use client';

import { ReactNode } from 'react';
import { Inbox } from 'lucide-react';

interface DataTableEmptyProps {
  /** Icon to display (defaults to Inbox) */
  icon?: ReactNode;
  
  /** Title text */
  title: string;
  
  /** Description text */
  description?: string;
  
  /** Optional action button */
  action?: {
    label: string;
    onClick: () => void;
  };
}

export function DataTableEmpty({
  icon,
  title,
  description,
  action,
}: DataTableEmptyProps) {
  return (
    <div className="bg-surface-elevated rounded-2xl border border-border-light shadow-theme-xs">
      <div className="p-12 text-center">
        {/* Icon */}
        <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-primary-light/60 text-text-brand flex items-center justify-center">
          {icon || <Inbox className="w-8 h-8 text-text-muted" />}
        </div>
        
        {/* Title */}
        <h3 className="text-lg font-medium text-text-primary mb-2">
          {title}
        </h3>
        
        {/* Description */}
        {description && (
          <p className="text-sm text-text-secondary mb-6 max-w-md mx-auto">
            {description}
          </p>
        )}
        
        {/* Action Button */}
        {action && (
          <button
            onClick={action.onClick}
            className="px-4 py-2 bg-primary text-white rounded-lg shadow-theme-xs hover:bg-primary-hover transition-colors"
          >
            {action.label}
          </button>
        )}
      </div>
    </div>
  );
}
