'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { PageBreadCrumb } from '@/components/common/PageBreadCrumb';
import { CafeteriaCart } from './CafeteriaCart';
import { CafeteriaCheckoutResult } from './CafeteriaCheckoutResult';
import { CafeteriaItemGrid } from './CafeteriaItemGrid';
import { NfcCheckoutPanel } from './NfcCheckoutPanel';
import {
  addItemToCart,
  clearCart,
  createCheckoutAttemptIdempotencyKey,
  decreaseCartItem,
  getCartItemCount,
  getCartSubtotal,
  increaseCartItem,
  removeCartItem,
  toCafeteriaCheckoutItems,
} from '../utils/cart';
import { mapCafeteriaCheckoutError, type CafeteriaCheckoutFormValues } from '../utils/validation';
import { useCafeteriaItems, useCreateNfcCheckout } from '@/lib/api/hooks/use-cafeteria';
import type { CafeteriaCartItem, CafeteriaItemEntity, CafeteriaOrderEntity } from '@/types/cafeteria';

export function CafeteriaPosView() {
  const t = useTranslations('cafeteria');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CafeteriaCartItem[]>([]);
  const [checkoutResult, setCheckoutResult] = useState<CafeteriaOrderEntity | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);

  const query = useMemo(
    () => ({
      search: search.trim() || undefined,
      status: 'Available' as const,
    }),
    [search],
  );

  const { data: items = [], isLoading, error } = useCafeteriaItems(query);
  const createCheckout = useCreateNfcCheckout({
    suppressSuccessToast: true,
    suppressErrorToast: true,
  });

  const selectedQuantities = useMemo<Record<string, number>>(
    () =>
      cart.reduce<Record<string, number>>((acc, entry) => {
        acc[entry.item.id] = entry.quantity;
        return acc;
      }, {}),
    [cart],
  );

  const subtotal = useMemo(() => getCartSubtotal(cart), [cart]);
  const cartCount = useMemo(() => getCartItemCount(cart), [cart]);

  const handleAddItem = (item: CafeteriaItemEntity) => {
    if (item.status !== 'Available') {
      toast.error(t('errors.inactiveItem'));
      return;
    }

    setCart((current) => addItemToCart(current, item));
  };

  const handleIncrease = (itemId: string) => {
    setCart((current) => increaseCartItem(current, itemId));
  };

  const handleDecrease = (itemId: string) => {
    setCart((current) => decreaseCartItem(current, itemId));
  };

  const handleRemove = (itemId: string) => {
    setCart((current) => removeCartItem(current, itemId));
  };

  const handleClear = () => {
    setCart(clearCart());
  };

  const handleStartNewOrder = () => {
    setCheckoutResult(null);
    setCheckoutError(null);
    setCart(clearCart());
    setResetKey((current) => current + 1);
  };

  const handleCheckout = async (values: CafeteriaCheckoutFormValues) => {
    setCheckoutError(null);

    const itemsPayload = toCafeteriaCheckoutItems(cart);
    if (itemsPayload.length === 0) {
      setCheckoutError(t('errors.emptyCart'));
      return;
    }

    try {
      const response = await createCheckout.mutateAsync({
        payload: {
          eventId: values.eventId.trim(),
          items: itemsPayload,
          idempotencyKey: values.idempotencyKey?.trim() || createCheckoutAttemptIdempotencyKey(),
        },
        deviceCredentials: {
          deviceUid: values.deviceUid.trim(),
          deviceSecret: values.deviceSecret,
        },
      });

      setCheckoutResult(response);
      setCart(clearCart());
      setResetKey((current) => current + 1);
      toast.success(t('messages.checkoutSuccess'));
    } catch (error: unknown) {
      const friendlyMessage = mapCafeteriaCheckoutError(error, t);
      setCheckoutResult(null);
      setCheckoutError(friendlyMessage);
      toast.error(friendlyMessage);
    }
  };

  return (
    <div className="space-y-6">
      <PageBreadCrumb
        pageTitle={t('page.title')}
        items={[
          { label: t('breadcrumb.admin'), href: '/admin/dashboard' },
          { label: t('breadcrumb.cafeteriaPos') },
        ]}
      />

      <div>
        <h1 className="text-2xl font-bold text-text-primary">{t('page.title')}</h1>
        <p className="mt-1 text-sm text-text-secondary">{t('page.description')}</p>
      </div>

      <section className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          <div>
            <h2 className="text-lg font-semibold text-text-primary">{t('items.title')}</h2>
            <p className="mt-1 text-sm text-text-secondary">{t('items.description')}</p>
          </div>

          <CafeteriaItemGrid
            items={items}
            loading={isLoading}
            search={search}
            onSearchChange={setSearch}
            onAddItem={handleAddItem}
            selectedQuantities={selectedQuantities}
          />

          {error ? (
            <div className="rounded-2xl border border-error-200 bg-error-50 p-6 text-sm text-error-600">
              {t('errors.loadItems')}
            </div>
          ) : null}
        </div>

        <div className="space-y-6">
          <CafeteriaCart
            items={cart}
            onIncrease={handleIncrease}
            onDecrease={handleDecrease}
            onRemove={handleRemove}
            onClear={handleClear}
          />

          <NfcCheckoutPanel
            cartCount={cartCount}
            cartSubtotal={subtotal}
            currency={cart[0]?.item.currency}
            isSubmitting={createCheckout.isPending}
            errorMessage={checkoutError}
            resetKey={resetKey}
            onCheckout={handleCheckout}
          />

          {checkoutResult ? (
            <CafeteriaCheckoutResult order={checkoutResult} onStartNewOrder={handleStartNewOrder} />
          ) : null}
        </div>
      </section>
    </div>
  );
}

export default CafeteriaPosView;
