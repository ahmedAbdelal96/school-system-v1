## Phase 07 – Payments & Cafeteria

Purpose: Enable ordering and payment flows with wallets/fees.

### Models

CafeteriaItems, CafeteriaOrders, CafeteriaOrderItems, StudentWallets, WalletTransactions, OnlinePayments, StudentFees, Partners, PartnerOffers, OfferRedemptions

### Modules

Cafeteria, Wallets, Payments, Fees, Partners/Offers

### Build Sequence

1. Wallets + Transactions (top-up, debit, refund)
2. Cafeteria items + orders (+ order items); inventory/reservations optional
3. Fees (per student/class); invoice generation; payment linkage
4. OnlinePayments integration (provider-agnostic abstraction)
5. Offers/Partners and redemptions

### Cross-Cutting

- Idempotency keys; double-entry invariants; reconciliation exports

### Exit Criteria

- Students can place orders; fees issued and paid; wallet balances accurate

### Verification

- Top-up → order lunch → check balances and transactions; pay fee → invoice closed
