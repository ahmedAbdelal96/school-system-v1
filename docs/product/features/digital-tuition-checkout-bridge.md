# Feature Specification: Digital Tuition 1-Click Checkout Bridge

**Status:** Approved  
**Target Milestone:** Milestone Q1 (Ergonomics & FinTech Acceleration)  
**Feature Owner:** Senior FinTech Engineer & Product Lead  
**Related Epic:** FinTech Core & Parent Engagement  

---

## 1. Business Problem & Motivation

### 1.1 User Story Framing (Mandatory — Constitution Article 19)
- **As a** Parent of one or more enrolled school students,
- **I want** a seamless, 1-click digital checkout bridge directly within my parent portal to settle tuition invoices and term installments via Card, Apple Pay, or regional payment gateways,
- **So that** I can pay my children's school fees instantly 24/7 without visiting the school accounting office in person, receiving instantaneous official payment receipts and automated ledger clearance.

- **As a** School Chief Financial Officer / Accountant,
- **I want** parent online payments to be verified via cryptographic webhooks, protected by strict idempotency keys, and automatically posted to the double-entry General Ledger,
- **So that** tuition cash collections accelerate by >30% while maintaining zero unrecorded transactions, zero ledger drift, and elimination of manual bank slip verification.

### 1.2 The Real School Problem
In traditional K-12 school administration, tuition fee collection is notoriously friction-heavy:
1. **Queuing & Physical Inconvenience:** Parents must physically visit school cashier desks during limited working hours or make manual bank wire transfers and email deposit slips.
2. **Reconciliation Friction:** Accountants spend hundreds of hours manually matching bank statement lines with student IDs, leading to unapplied payments and delayed student clearances.
3. **Double Billing & Disputes:** Lack of real-time status synchronization between payment gateways and student fee ledgers causes disputed overdue penalties or duplicate payments.

### 1.3 Target Users & Personas
- **Primary Persona:** Parent (`PARENT` role / `Parent` persona)
- **Secondary Persona:** School Accountant (`Accountant` role / `Staff` persona), School Owner & Principal

### 1.4 Business & Product Value
- **Operational Value:** Eliminates manual payment recording and deposit receipt matching for 90%+ of tuition transactions.
- **Financial Value:** Accelerates tuition settlement velocity by 30-45% and reduces overdue aging balances.
- **Risk & Integrity Value:** Guarantees cryptographic webhook verification, strict idempotency to prevent duplicate charges, and atomic double-entry ledger journals.

---

## 2. Article 21 Change Impact Analysis Protocol

### 2.1 Affected Backend Modules
- `nestjs-school-api-v1/src/modules/operations/fees-finance`:
  - New service / provider bridge: `DigitalCheckoutBridgeService` / `TuitionCheckoutProvider` handling checkout intent dispatch, redirect URL construction, and webhook callback processing.
  - Integration with existing `FeePaymentIntents` and `FeePayments` in `fees-finance.service.ts`.
  - Webhook endpoint added to `fees-finance.controller.ts` (public endpoint with HMAC signature validation).
- `nestjs-school-api-v1/src/modules/people/parents`:
  - Expose/enhance checkout initiation endpoint in `parents.controller.ts` / `parent-dashboard.controller.ts` for 1-click session creation.

### 2.2 Database & Schema Impact
- Uses existing relational models:
  - `fee_invoices` (Gross total, balance amount, status, lifecycle locks)
  - `fee_installments` (Installment breakdown and balances)
  - `fee_payment_intents` (`createIdempotencyKey`, `confirmIdempotencyKey`, `allocationPlan`, `status`, `providerReference`, `confirmedPaymentId`)
  - `fee_payments` (`receiptNumber`, `idempotencyKey`, `method`, `auditMeta`)
  - `fee_payment_allocations` (Exact installment split)
  - `gatewayWebhookLogs` (Audit trail for incoming webhook payloads, signature validation status, and processing state)
- No breaking schema migrations required; existing Prisma models support multi-invoice payment intents and webhook logging.

### 2.3 API Impact
- **New / Enhanced Endpoints:**
  - `POST /api/v1/parents/finance/checkout-session` — Initiates secure digital checkout session with redirect/token metadata.
  - `POST /api/v1/fees-finance/webhooks/digital-tuition` — Cryptographically verified gateway webhook handler that confirms intents and posts ledger journals.
  - `GET /api/v1/parents/finance/payment-intents/:id/status` — Real-time polling/verification endpoint for parent UI after gateway return.

### 2.4 Frontend Impact (`school-dashboard`)
- **Parent Portal Enhancement:**
  - Enhance `AudienceFinanceDetails.tsx` and child finance page with a modern "1-Click Digital Checkout" drawer/modal.
  - Visual breakdown of selected invoices, payment method badges (Credit/Debit Card, Apple Pay, Online Gateway), and instant receipt download upon completion.
  - Seamless redirection handling when returning from gateway checkout with toast confirmation.
- **Bilingual i18n:**
  - Keys added to `messages/en/financeSurfaces.json` and `messages/ar/financeSurfaces.json`.

### 2.5 Security Impact
- Multi-tenant school isolation enforced on every intent and webhook (`schoolId` verification).
- Parent-child relation validation (`assertParentChildLink`).
- Cryptographic HMAC SHA-512 / SHA-256 signature verification on all gateway webhooks.
- Strict idempotency key enforcement preventing double payments on network retries or fast double-clicks.
- Rate limiting applied to checkout session creation.

### 2.6 Migration & Rollback Strategy
- Non-destructive and backward compatible.
- Legacy manual payment recording by accountants remains fully functional alongside digital 1-click checkout.

---

## 3. User Journey & Step-by-Step Workflow

```text
[Parent Portal Invoices] -> [Select Outstanding Invoices/Installments] -> [Click 'Pay with 1-Click Checkout']
                                                                                    |
                                                                                    v
[Instant Receipt & Balance Update] <- [Webhook / Confirmation Journal] <- [Gateway Secure Authorization]
```

1. **Discovery & Selection:**
   - Parent visits `/[locale]/parent/finance` or `/[locale]/parent/children/[studentId]/finance`.
   - Outstanding invoices are clearly displayed with status badges (`Open`, `Partial`, `Overdue`).
   - Parent can select one or more invoices or click "Pay Now" on a specific installment.
2. **1-Click Checkout Initiation:**
   - Parent clicks "Pay Now" / "1-Click Checkout".
   - System creates a `PENDING` `FeePaymentIntent` with client-provided or auto-generated `createIdempotencyKey`.
   - System returns checkout session URL and metadata.
3. **Gateway Authorization:**
   - Parent is presented with the secure digital checkout frame or redirected to the compliant payment gateway (supporting Apple Pay / Card).
   - Parent authorizes payment with 3D-Secure OTP.
4. **Webhook & Confirmation:**
   - Payment gateway dispatches server-to-server webhook callback to `/api/v1/fees-finance/webhooks/digital-tuition`.
   - Backend verifies HMAC signature, finds the pending `FeePaymentIntent`, confirms payment in a database transaction:
     - Issues unique receipt number (`REC-YYYYMMDD-XXXXXX`).
     - Updates invoice paid and balance amounts.
     - Creates double-entry General Ledger journal debiting `BANK_ACCOUNT` / `CLEARING_ACCOUNT` and crediting `STUDENT_RECEIVABLE`.
     - Marks intent as `CONFIRMED`.
5. **Real-time UX Sync & Receipt:**
   - Parent portal displays instantaneous success notification with link to download official electronic receipt.

---

## 4. Technical Architecture & Ledger Invariance

### 4.1 Double-Entry General Ledger Rules
In strict compliance with **Constitution Article 9 & 10**:
- Base fee structures and historical transaction lines are immutable.
- Direct balance modification without balanced ledger journal entries is strictly prohibited.
- Upon online payment confirmation:
  ```text
  Debit:  BANK_ACCOUNT / CASH_CLEARING (Asset increases)
  Credit: STUDENT_RECEIVABLE           (Asset decreases)
  ```
- If multi-invoice allocation applies, `FeePaymentAllocations` explicitly track the exact amounts allocated across installments.

### 4.2 Webhook Handling & Idempotency Architecture
- **HMAC Verification:** The webhook endpoint verifies HMAC signatures against configured gateway secrets.
- **Webhook Audit Log:** Raw headers, payload, and signature verification results are logged into `GatewayWebhookLogs`.
- **Idempotency Guard:** `confirmIdempotencyKey` prevents duplicate transaction creation if the gateway retries webhook delivery.

---

## 5. API Specifications

### 5.1 Create Digital Checkout Session
```http
POST /api/v1/parents/finance/checkout-session
Authorization: Bearer <parent_jwt>
Content-Type: application/json
```
**Request Body:**
```json
{
  "studentId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "invoiceIds": ["7b9f8e43-1234-4567-89ab-cdef01234567"],
  "amount": 2500.00,
  "currency": "EGP",
  "method": "Online",
  "idempotencyKey": "chk_1719500000_abc123"
}
```
**Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "intentId": "e3b0c442-98fc-1c14-9afb-4c7fa1a0e889",
    "checkoutUrl": "https://accept.paymob.com/api/acceptance/iframes/...",
    "amount": 2500.00,
    "currency": "EGP",
    "status": "PENDING",
    "expiresAt": "2026-09-27T16:15:00.000Z"
  },
  "message": "Checkout session initialized"
}
```

### 5.2 Confirm Payment / Gateway Webhook
```http
POST /api/v1/fees-finance/webhooks/digital-tuition
X-Gateway-Signature: <hmac_sha512_hash>
Content-Type: application/json
```
**Webhook Payload:**
```json
{
  "type": "TRANSACTION",
  "obj": {
    "id": 987654321,
    "success": true,
    "amount_cents": 250000,
    "currency": "EGP",
    "order": {
      "merchant_order_id": "e3b0c442-98fc-1c14-9afb-4c7fa1a0e889"
    },
    "data": {
      "message": "Approved"
    }
  }
}
```

---

## 6. Acceptance Criteria

- [ ] **AC-1:** Parent can select single or multiple unpaid invoices and initiate a 1-click checkout session.
- [ ] **AC-2:** Unauthorized parents attempting to initiate payment for an unlinked student receive `403 Forbidden`.
- [ ] **AC-3:** Checkout initiation enforces idempotency: retried requests with identical key return the existing intent without creating duplicate records.
- [ ] **AC-4:** Successful gateway webhook verification automatically updates invoice balances, generates official receipt number, and records balanced double-entry ledger entries.
- [ ] **AC-5:** Voided or locked invoices cannot be checked out; system returns clear error.
- [ ] **AC-6:** Webhook endpoint validates HMAC signatures and logs raw payloads in `gatewayWebhookLogs`.
- [ ] **AC-7:** Bilingual parent UI displays localized checkout summaries, Apple Pay / Card badges, and live receipt status in Arabic (RTL) and English (LTR).

---

## 7. Verification & Testing Plan

### 7.1 Automated Tests
- **Unit Tests:** `digital-tuition-checkout.service.spec.ts` testing checkout session creation, webhook HMAC validation, idempotency conflicts, and ledger journal generation.
- **Typecheck & Quality Checks:** `npx tsc --noEmit`, `npm run check:nav`, `npm run check:i18n`.

### 7.2 Manual Verification
- Simulate parent invoice selection and checkout modal flow in Arabic and English.
- Verify simulated webhook confirmation posts payment and generates official receipt.
