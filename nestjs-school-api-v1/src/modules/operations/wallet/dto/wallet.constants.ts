import { PaymentMethod } from '@prisma/client';

export const WALLET_PAYMENT_METHODS = Object.values(PaymentMethod);

export type WalletPaymentMethod = PaymentMethod;
