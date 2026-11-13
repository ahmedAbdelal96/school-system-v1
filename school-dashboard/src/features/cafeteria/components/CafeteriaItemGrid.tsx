'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Plus, Search } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import Button from '@/components/ui/button/Button';
import InputField from '@/components/form/input/InputField';
import { Badge } from '@/components/ui/badge/Badge';
import type { CafeteriaItemEntity } from '@/types/cafeteria';
import { formatMoney } from '../utils/cart';

interface CafeteriaItemGridProps {
  items: CafeteriaItemEntity[];
  loading?: boolean;
  search?: string;
  onSearchChange?: (value: string) => void;
  onAddItem: (item: CafeteriaItemEntity) => void;
  selectedQuantities?: Record<string, number>;
}

function getItemLabel(item: CafeteriaItemEntity, locale: string): string {
  if (locale.startsWith('ar') && item.nameAr?.trim()) {
    return item.nameAr.trim();
  }

  return item.name;
}

function normalizeItemStatusKey(status?: string | null): string {
  if (typeof status !== 'string') {
    return 'available';
  }

  return status.trim().toLowerCase() || 'available';
}

export function CafeteriaItemGrid({
  items,
  loading = false,
  search = '',
  onSearchChange,
  onAddItem,
  selectedQuantities = {},
}: CafeteriaItemGridProps) {
  const t = useTranslations('cafeteria');
  const common = useTranslations('common');
  const locale = useLocale();

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <Card key={index}>
              <CardContent className="space-y-4 p-5">
                <div className="h-6 w-3/4 animate-pulse rounded bg-surface-tertiary" />
                <div className="h-4 w-1/2 animate-pulse rounded bg-surface-tertiary" />
                <div className="h-8 w-24 animate-pulse rounded bg-surface-tertiary" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-surface-tertiary">
            <Search className="h-5 w-5 text-text-muted" />
          </div>
          <h3 className="text-lg font-semibold text-text-primary">{t('items.empty')}</h3>
          <p className="mt-2 text-sm text-text-secondary">{t('items.emptyDescription')}</p>
          {onSearchChange ? (
            <div className="mt-6 max-w-sm mx-auto">
              <Button variant="outline" onClick={() => onSearchChange('')}>
                {t('actions.clearSearch')}
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {onSearchChange ? (
        <div className="flex items-center gap-3">
          <div className="w-full max-w-md">
            <InputField
              label={common('actions.search')}
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder={t('filters.searchPlaceholder')}
            />
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {items.map((item) => {
          const selectedQuantity = selectedQuantities[item.id] ?? 0;
          const isAvailable = item.status === 'Available';

          return (
            <Card key={item.id} className={selectedQuantity > 0 ? 'border-primary/40 shadow-theme-sm' : ''}>
              <CardContent className="space-y-4 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-text-primary">
                      {getItemLabel(item, locale)}
                    </h3>
                    {item.category ? (
                      <p className="mt-1 text-xs text-text-secondary">{item.category}</p>
                    ) : null}
                  </div>
                  <Badge
                    variant={item.status === 'Available' ? 'success' : 'warning'}
                    size="sm"
                  >
                    {t(`itemStatus.${normalizeItemStatusKey(item.status)}`)}
                  </Badge>
                </div>

                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-xs text-text-muted">{t('items.price')}</p>
                    <p className="text-lg font-semibold text-text-primary">
                      {formatMoney(item.price, item.currency || 'EGP', locale)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-text-muted">{t('items.stock')}</p>
                    <p className="text-sm font-medium text-text-primary">
                      {item.stock ?? t('items.stockUnknown')}
                    </p>
                  </div>
                </div>

                {selectedQuantity > 0 ? (
                  <p className="text-xs font-medium text-primary">
                    {t('items.selectedCount', { count: selectedQuantity })}
                  </p>
                ) : null}

                <Button
                  className="w-full"
                  onClick={() => onAddItem(item)}
                  disabled={!isAvailable}
                  startIcon={<Plus className="h-4 w-4" />}
                >
                  {isAvailable ? t('actions.addToCart') : t('actions.unavailable')}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export default CafeteriaItemGrid;
