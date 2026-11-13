# Smart School System --- Partner Management Project Checkpoint

**Date:** 2026-08-25\
**Project:** Smart School System\
**Domain:** Partner Management\
**Overall current status:** **Frontend Closure BLOCKED --- main
lifecycle PASS**

------------------------------------------------------------------------

## 1. Executive Summary

Partner Management has been designed and implemented as **one integrated
business domain**.

The domain covers the complete lifecycle of the relationship between the
school and an external business partner:

``` text
Partner Onboarding
→ Approval
→ Activation
→ Offers
→ Eligibility
→ Redemption
→ Financial Obligation
→ Settlement
→ Payment / Finance Boundary
→ Reversal / Correction
→ Business History
→ Suspension / Closure
```

The decision is that **Partner Management and Partner Settlements are
one module**, not two independent products.

The Partner is a **business entity**, not automatically a system user.
School staff manage the relationship. A future Partner Portal/Login can
be added later without changing the core domain.

Financial direction supports both:

``` text
SCHOOL_TO_PARTNER
PARTNER_TO_SCHOOL
NONE
```

The exact Ledger account mapping remains a Finance dependency. Payment
therefore remains deliberately **fail-closed** until approved Ledger
mapping exists.

------------------------------------------------------------------------

# 2. Work Completed

## Phase 1 --- Product Specification & Full Lifecycle Blueprint

Completed.

Created and reviewed:

-   Partner Management Gap Analysis
-   Partner Management Domain Architecture
-   Partner Management Lifecycle & Business Flows
-   Partner Management API & Web Blueprint

### Key architectural decision

Partner Management owns:

-   Partners
-   Partner onboarding/approval/lifecycle
-   Partner documents
-   Partner offers
-   Eligibility
-   Redemptions
-   Reversals
-   Financial obligations
-   Settlements
-   Partner business history
-   Notifications/outbox integration

It consumes existing:

-   Authentication
-   Tenant/school resolution
-   Uploads
-   Notifications
-   Outbox
-   NFC
-   Finance/Ledger
-   Student master data

It does **not** replace those infrastructure domains.

------------------------------------------------------------------------

# 3. Canonical Domain Model

``` text
School
└── Partner
    ├── PartnerDocument
    ├── PartnerHistory
    ├── PartnerOffer
    │   ├── OfferEligibility
    │   └── OfferRedemption
    │       ├── Reversal / Adjustment
    │       └── Financial Obligation
    └── Settlement
        ├── SettlementLine
        └── SettlementAdjustment
```

## Partner

School-scoped business entity.

Important rules:

-   `schoolId` is mandatory.
-   Partner does not require login.
-   Partner ownership is separate from user authentication.
-   Lifecycle is explicitly controlled.
-   Business history is retained.

## Offer

Offer terms are versioned/immutable once activated.

Historical redemptions use snapshots rather than reading mutable current
offer values.

## Redemption

Redemption rows are authoritative historical truth.

The system uses:

-   Idempotency key
-   Request hash
-   PostgreSQL locking
-   Serializable transaction
-   Immutable benefit snapshot
-   Eligibility snapshot
-   Reversal protection

## Settlement

Settlement lines snapshot the obligations used for calculation.

A redemption/obligation cannot be reused in another settlement.

------------------------------------------------------------------------

# 4. Partner Lifecycle

Current implemented lifecycle:

``` text
PROSPECT
   ↓
ONBOARDING
   ↓
PENDING_APPROVAL
   ↓
ACTIVE
```

Operational states also include:

``` text
SUSPENDED
CLOSED
```

The frontend/backend contract was corrected so approval transitions to:

``` text
ONBOARDING
```

and activation then moves the Partner to:

``` text
ACTIVE
```

No automatic activation or silent reopening is allowed.

------------------------------------------------------------------------

# 5. Offer Lifecycle

``` text
DRAFT
→ PENDING_APPROVAL
→ APPROVED
→ ACTIVE
```

Additional states:

``` text
SUSPENDED
EXPIRED
REJECTED
```

Activated offer terms are protected from historical mutation.

------------------------------------------------------------------------

# 6. Redemption Lifecycle

``` text
VALIDATED
→ CONFIRMED
→ REVERSED
```

Eligibility supports:

-   Student
-   Parent
-   Staff

Parent eligibility validates the parent-child relationship on the
backend.

NFC may provide identity/evidence but never bypasses:

-   Partner validation
-   Offer validation
-   School isolation
-   Eligibility
-   Permission checks

------------------------------------------------------------------------

# 7. Financial Model

The system supports:

### School → Partner

The school owes the Partner.

### Partner → School

The Partner owes the school.

### Non-financial

``` text
NONE
```

The system does not assume one financial direction globally.

Currency is resolved from the school's configured currency.

The frontend cannot select or override currency.

------------------------------------------------------------------------

# 8. Settlement Lifecycle

Implemented calculation and approval:

``` text
OPEN
→ CALCULATED
→ PENDING_APPROVAL
→ APPROVED
```

Payment remains behind the Finance boundary.

Expected behavior when Ledger mapping is unavailable:

``` text
HTTP 409
```

Localized message communicates that payment is currently unavailable
until approved finance account mapping is configured.

The system must not:

-   Invent Ledger accounts
-   Guess account codes
-   Create fake journal entries
-   Mark settlement as PAID
-   Claim payment succeeded

------------------------------------------------------------------------

# 9. Backend Implementation

Backend location:

``` text
E:\Web\Projects\full projects\school-system\nestjs-school-api-v1\src\modules\engagement\partner-management
```

Main files:

``` text
partner-management.controller.ts
partner-management.service.ts
partner-management.dto.ts
partner-management.service.spec.ts
```

Database migration:

``` text
prisma/migrations/20260825180000_partner_management_foundation
```

The backend uses existing:

-   Tenant isolation
-   Auth guards
-   Permission catalog
-   Uploads
-   Outbox
-   Audit Logs
-   School currency resolution

No global tenant bypass was introduced.

------------------------------------------------------------------------

# 10. Backend Security

Every Partner operation is:

-   Authenticated
-   Permission guarded
-   School scoped
-   Server validated

Client cannot provide authoritative:

-   `schoolId`
-   Actor
-   Currency
-   Financial totals
-   Approval state

Cross-school IDs are rejected using the existing safe 403/404
convention.

------------------------------------------------------------------------

# 11. PostgreSQL Concurrency Verification

Real PostgreSQL concurrency testing was completed using independent
connections.

Verified scenarios:

  Scenario                         Result
  -------------------------------- --------------------
  Final-seat redemption race       PASS
  Same idempotency key             PASS
  Same key / different payload     PASS
  Different idempotency keys       PASS
  Redemption + reversal race       PASS
  Concurrent settlement creation   PASS
  Concurrent payment retry         PASS / fail-closed
  Cross-school concurrent access   PASS
  Transaction rollback             PASS

Verified no:

-   Overbooking
-   Duplicate obligations
-   Duplicate history
-   Duplicate outbox events
-   Duplicate settlement lines
-   Duplicate settlement usage

Database constraints were also verified for:

-   Redemption idempotency
-   Settlement period uniqueness
-   Settlement line uniqueness
-   Obligation settlement uniqueness
-   Partner documents
-   Foreign keys

------------------------------------------------------------------------

# 12. Backend Verification Results

Current verified results:

``` text
Prisma validate                 PASS
Prisma generate                 PASS
Migration status                PASS
TypeScript                      PASS
Backend build                   PASS
Partner focused lint            PASS
Partner unit tests              PASS
Full backend unit suite         PASS
PostgreSQL concurrency proof    PASS
Cleanup verification            PASS
```

The backend implementation boundary is therefore considered **PASS**.

------------------------------------------------------------------------

# 13. Frontend Implementation

Frontend location:

``` text
E:\Web\Projects\full projects\school-system\school-dashboard\src\features\partner-management
```

Implemented as one integrated workspace.

Main areas:

``` text
Partners
Offers
Redemptions
Settlements
Documents
History
```

Main components include:

``` text
PartnerStatusBadge
OfferStatusBadge
SettlementStatusBadge
FinancialDirectionBadge
CreatePartnerModal
PartnersList
CreateEditOfferModal
OffersList
RedemptionModal
RedemptionsList
CalculateSettlementModal
SettlementsList
SettlementDetailsView
PartnerDocumentsTab
PartnerHistoryTimeline
PartnerWorkspace
```

Navigation uses one permission-driven entry:

``` text
/admin/partner-management
```

Partner details:

``` text
/admin/partner-management/:id
```

No separate Partner and Settlement products were created.

------------------------------------------------------------------------

# 14. Frontend Product Decisions

Confirmed:

-   Partner is a business entity.
-   No external Partner Portal currently.
-   School staff manage the relationship.
-   Partners and Settlements are one integrated domain.
-   Financial direction is dynamic.
-   Currency comes from backend/school settings.
-   Frontend performs no authoritative financial calculations.
-   Payment failure is displayed as a controlled business state.
-   No raw enum keys are shown to users.
-   Arabic/English and RTL/LTR are supported.

------------------------------------------------------------------------

# 15. Authentication Fix During QA

A real authentication/session issue was discovered during Partner
browser QA.

The frontend login flow had been using a legacy token path while the
application layout used the canonical Server Action/auth-cookie flow.

This was corrected.

After correction:

``` text
POST /auth/login     200
/auth/me             200
GET /partners        200
```

Fresh browser sessions became stable.

No authentication guard was bypassed.

No token was stored in localStorage.

------------------------------------------------------------------------

# 16. Frontend Bugs Found and Fixed

During real browser testing, several actual contract defects were found
and fixed:

### Partner Approval State

Frontend expected:

``` text
APPROVED
```

Backend actually transitions to:

``` text
ONBOARDING
```

Frontend was aligned with backend.

### Redemption Contract

Backend returned:

``` text
valid
```

Frontend expected:

``` text
eligible
```

The frontend contract was corrected.

### Settlement End Date

The date-only end value was being interpreted at the beginning of the
day.

It was corrected so the settlement end date is inclusive.

### Partner Lint

Four React correctness/lint issues were fixed.

No lint suppression was introduced.

------------------------------------------------------------------------

# 17. Successful Browser Business Lifecycle

A real authenticated browser lifecycle passed:

``` text
Fresh Login
↓
Create Partner
↓
Submit Partner
↓
Approve Partner
↓
Activate Partner
↓
Create Offer
↓
Submit Offer
↓
Approve Offer
↓
Activate Offer
↓
Select Eligible Student
↓
Validate Redemption
↓
Confirm Redemption
↓
Calculate Settlement
↓
Approve Settlement
↓
Attempt Payment
↓
Finance Fail-Closed
↓
View Partner History
```

The main business lifecycle is therefore **PASS**.

------------------------------------------------------------------------

# 18. Finance Fail-Closed Browser Verification

Payment was attempted in the real browser.

Expected controlled behavior occurred:

``` text
409 Conflict
```

The settlement did not become:

``` text
PAID
```

No payment reference was fabricated.

No Ledger journal was created.

No false success was displayed.

This behavior is correct until Finance provides approved account
mapping.

------------------------------------------------------------------------

# 19. Localization and Responsive Work

Already verified:

``` text
Arabic / RTL      PASS
English / LTR     PASS
390 × 844 Mobile  PASS
```

Existing evidence includes:

``` text
03-partner-created.png
04-partner-active.png
05-offer-active.png
06-redemption-confirmed.png
07-settlement-details.png
08-payment-fail-closed.png
09-partner-history.png
10-ar-rtl.png
11-en-ltr.png
12-mobile.png
```

------------------------------------------------------------------------

# 20. Current Frontend QA Status

The current final QA status is:

# BLOCKED --- Closure Evidence Incomplete

The main business lifecycle is already verified.

Remaining closure evidence:

### A. Cross-School Isolation

Need a dedicated browser test using a real user from another school.

Expected:

``` text
403 / 404
```

with no disclosure of School A data.

Must test at least Partner access and preferably related:

-   Offers
-   History
-   Documents
-   Redemptions
-   Settlements

### B. Restricted Permissions

Need dedicated restricted users to verify direct authorization for:

``` text
partners:approve
partners:offers:approve
partners:redemptions:reverse
partners:settlements:calculate
partners:settlements:approve
partners:settlements:pay
partners:settlements:reverse
```

Both UI and direct API authorization should be checked.

### C. Responsive Closure

Need final evidence at:

``` text
1440px
1024px
390×844
```

The 390×844 evidence already exists.

------------------------------------------------------------------------

# 21. Final Closure Plan

The next and final QA phase is:

``` text
Phase Partner Management — Final Security & Responsive Closure Verification
```

It must **not** restart the full Partner lifecycle.

It should only:

1.  Verify cross-school isolation.
2.  Verify restricted permissions.
3.  Verify approval/activation authorization.
4.  Verify redemption reversal authorization.
5.  Verify settlement authorization.
6.  Verify 1440px responsive layout.
7.  Verify 1024px responsive layout.
8.  Reconfirm 390×844 if needed.
9.  Perform final Arabic/English spot check.
10. Check browser console/network.
11. Clean all QA data.
12. Update final QA documentation.

------------------------------------------------------------------------

# 22. Closure Rule

Do not declare:

``` text
PASS
```

until all three remaining evidence groups are completed:

``` text
Cross-School Security
Restricted Permissions
Responsive 1440 / 1024 / 390
```

If all pass:

``` text
PARTNER MANAGEMENT — CLOSED
```

If any remains unverified:

``` text
BLOCKED
```

No new scope should be introduced unless a real defect is discovered.

------------------------------------------------------------------------

# 23. Important Product Decisions for Future

These are intentionally deferred and are **not blockers** for the
current Partner Management closure:

### Partner Portal

Future option:

-   Partner login
-   Partner-scoped permissions
-   Partner dashboard
-   Partner self-service

Current decision:

``` text
NOT NOW
```

School staff manage the Partner relationship.

### Finance Ledger Mapping

Future Finance decision must define mappings for:

``` text
SCHOOL_TO_PARTNER
PARTNER_TO_SCHOOL
```

and:

-   Ledger accounts
-   Posting interface
-   Reversal interface
-   Payment atomicity

Until then payment remains fail-closed.

### Partner Reopening

Current recommendation:

``` text
CLOSED = terminal
```

A new relationship should normally create a new Partner record unless a
future explicit reopening policy is approved.

------------------------------------------------------------------------

# 24. Current Overall Assessment

## Backend

**PASS**

The Partner backend domain, tenant isolation, permissions, lifecycle,
concurrency, idempotency, settlement calculation, history, and
fail-closed finance boundary are implemented and verified.

## Frontend

**BLOCKED --- Final QA Evidence Only**

The actual business lifecycle works in the browser.

The remaining work is closure evidence, not rebuilding the product.

## Product Architecture

**APPROVED**

Partner and Partner Settlements are one integrated domain.

The business relationship supports both financial directions:

``` text
School → Partner
Partner → School
```

plus non-financial relationships.

The architecture is ready for final security/responsive closure.
