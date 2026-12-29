import type {
  CafeteriaCartItem,
  CafeteriaItemEntity,
  CafeteriaNfcCheckoutDto,
} from '@/types/cafeteria';

export function createCheckoutAttemptIdempotencyKey(prefix = 'cafeteria-pos'): string {
  const randomId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  return `${prefix}:${randomId}`;
}

export function addItemToCart(cart: CafeteriaCartItem[], item: CafeteriaItemEntity): CafeteriaCartItem[] {
  const existing = cart.find((entry) => entry.item.id === item.id);
  if (existing) {
    return cart.map((entry) =>
      entry.item.id === item.id
        ? { ...entry, quantity: entry.quantity + 1 }
        : entry,
    );
  }

  return [...cart, { item, quantity: 1 }];
}

export function increaseCartItem(cart: CafeteriaCartItem[], itemId: string): CafeteriaCartItem[] {
  return cart.map((entry) =>
    entry.item.id === itemId
      ? { ...entry, quantity: entry.quantity + 1 }
      : entry,
  );
}

export function decreaseCartItem(cart: CafeteriaCartItem[], itemId: string): CafeteriaCartItem[] {
  return cart
    .map((entry) =>
      entry.item.id === itemId
        ? { ...entry, quantity: Math.max(0, entry.quantity - 1) }
        : entry,
    )
    .filter((entry) => entry.quantity > 0);
}

export function setCartItemQuantity(
  cart: CafeteriaCartItem[],
  itemId: string,
  quantity: number,
): CafeteriaCartItem[] {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return cart.filter((entry) => entry.item.id !== itemId);
  }

  return cart.map((entry) =>
    entry.item.id === itemId
      ? { ...entry, quantity }
      : entry,
  );
}

export function removeCartItem(cart: CafeteriaCartItem[], itemId: string): CafeteriaCartItem[] {
  return cart.filter((entry) => entry.item.id !== itemId);
}

export function clearCart(): CafeteriaCartItem[] {
  return [];
}

export function getCartSubtotal(cart: CafeteriaCartItem[]): number {
  return cart.reduce((sum, entry) => sum + entry.item.price * entry.quantity, 0);
}

export function getCartItemCount(cart: CafeteriaCartItem[]): number {
  return cart.reduce((sum, entry) => sum + entry.quantity, 0);
}

export function toCafeteriaCheckoutItems(cart: CafeteriaCartItem[]): CafeteriaNfcCheckoutDto['items'] {
  return cart.map((entry) => ({
    itemId: entry.item.id,
    quantity: entry.quantity,
  }));
}

export function formatMoney(amount: number, currency = '', locale = 'en'): string {
  if (!currency) return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(amount);
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}
