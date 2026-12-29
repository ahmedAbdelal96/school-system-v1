import React from 'react';
import { useParentContext } from '../context/ParentContext';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { useTranslations } from 'next-intl';

export function ChildSelector() {
  const { selectedChildId, children, isLoading, selectChild } = useParentContext();
  const t = useTranslations('parents');

  if (isLoading) {
    return <Skeleton className="h-10 w-[200px]" />;
  }

  if (!children || children.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border-light bg-surface-secondary px-4 py-3 text-sm text-text-secondary">
        <p className="font-medium text-text-primary">{t('noChildrenLinked')}</p>
        <p className="mt-1 text-xs text-text-muted">{t('contactAdminToLink')}</p>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm font-medium text-muted-foreground hidden md:inline-block">
        {t('viewingAs')}:
      </span>
      <Select value={selectedChildId || ''} onValueChange={selectChild}>
        <SelectTrigger className="w-[200px] h-10 bg-surface-primary border-border-light">
          <SelectValue placeholder={t('selectChild')} />
        </SelectTrigger>
        <SelectContent>
          {children.map((child) => (
            <SelectItem key={child.studentId} value={child.studentId}>
              <div className="flex items-center gap-2">
                <Avatar className="h-6 w-6">
                  <AvatarImage src={child.avatar || ''} alt={child.studentName} />
                  <AvatarFallback>{child.studentName.charAt(0)}</AvatarFallback>
                </Avatar>
                <div className="flex flex-col text-left">
                    <span className="font-medium text-text-primary">{child.studentName}</span>
                    <span className="text-xs text-text-secondary"><bdi>{child.studentCode}</bdi>{child.className ? ` · ${child.className}` : ''}</span>
                </div>
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
