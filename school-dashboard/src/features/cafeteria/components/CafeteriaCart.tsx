'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Minus, Plus, Trash2, ShoppingCart, RotateCcw } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import Button from '@/components/ui/button/Button';
import { Badge } from '@/components/ui/badge/Badge';
import type { CafeteriaCartItem } from '@/types/cafeteria';
import { formatMoney, getCartSubtotal } from '../utils/cart';

interface CafeteriaCartProps {
  items: CafeteriaCartItem[];
  onIncrease: (itemId: string) => void;
  onDecrease: (itemId: string) => void;
  onRemove: (itemId: string) => void;
  onClear: () => void;
}

export function CafeteriaCart({ items, onIncrease, onDecrease, onRemove, onClear }: CafeteriaCartProps) {
  const t = useTranslations('cafeteria');
  const locale = useLocale();
  const subtotal = getCartSubtotal(items);
  const totalItems = items.reduce((sum, entry) => sum + entry.quantity, 0);

  return (
    <Card className="h-full">
      <CardHeader className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5" />
              {t('cart.title')}
            </CardTitle>
            <CardDescription>{t('cart.description')}</CardDescription>
          </div>
          <Badge variant="light">{t('cart.itemsCount', { count: totalItems })}</Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border-light bg-surface-primary p-6 text-center">
            <p className="text-sm font-medium text-text-primary">{t('cart.empty')}</p>
            <p className="mt-1 text-xs text-text-secondary">{t('cart.emptyDescription')}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((entry) => (
              <div
                key={entry.item.id}
                className="rounded-2xl border border-border-light bg-surface-primary p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h4 className="truncate text-sm font-semibold text-text-primary">
                      {locale.startsWith('ar') && entry.item.nameAr?.trim() ? entry.item.nameAr.trim() : entry.item.name}
                    </h4>
                    <p className="mt-1 text-xs text-text-secondary">
                      {formatMoney(entry.item.price, entry.item.currency || 'EGP', locale)}
                    </p>
                  </div>

                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => onRemove(entry.item.id)}
                    className="h-9 w-9 text-error-500 hover:text-error-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>

                <div className="mt-4 flex items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-2 rounded-full border border-border-light bg-surface-secondary px-2 py-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => onDecrease(entry.item.id)}
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </Button>
                    <span className="min-w-8 text-center text-sm font-semibold text-text-primary">
                      {entry.quantity}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => onIncrease(entry.item.id)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  </div>

                  <p className="text-sm font-semibold text-text-primary">
                    {formatMoney(entry.item.price * entry.quantity, entry.item.currency || 'EGP', locale)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="rounded-2xl border border-border-light bg-surface-secondary p-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-text-secondary">{t('cart.subtotal')}</span>
            <span className="text-lg font-semibold text-text-primary">
              {formatMoney(subtotal, items[0]?.item.currency || 'EGP', locale)}
            </span>
          </div>
          <p className="mt-2 text-xs text-text-secondary">{t('cart.backendNote')}</p>
        </div>

        <Button
          variant="outline"
          className="w-full"
          onClick={onClear}
          disabled={items.length === 0}
          startIcon={<RotateCcw className="h-4 w-4" />}
        >
          {t('actions.clearCart')}
        </Button>
      </CardContent>
    </Card>
  );
}

export default CafeteriaCart;
