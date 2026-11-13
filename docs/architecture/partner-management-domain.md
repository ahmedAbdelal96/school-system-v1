# Partner Management Domain Architecture

Status: **Implemented domain baseline — operator and Partner self-service boundaries are documented separately**

## Domain boundary

Partner Management is one bounded business domain. It owns the relationship
between a school and an external business partner, including onboarding,
offers, eligibility, redemption, financial obligations, settlements,
corrections, notifications, audit, history, and exit. Partner settlements are
not a separate unrelated module.

The domain does not own authentication infrastructure, school/tenant
resolution, uploads storage, NFC device/card infrastructure, student master
data, ledger account definition, or payment gateway infrastructure. It consumes
those existing capabilities through explicit interfaces.

## Canonical aggregate relationships

```text
School
 └── Partner
      ├── PartnerDocument ──> Upload
      ├── PartnerHistory
      ├── PartnerOffer (versioned commercial terms)
      │    ├── OfferEligibility
      │    └── OfferRedemption
      │          ├── RedemptionReversal / Adjustment
      │          └── SettlementLine (only if financially eligible)
      └── Settlement
           ├── SettlementLine
           ├── SettlementAdjustment
           └── LedgerJournal (only after Finance decision)
```

All domain records have a non-null `schoolId`. The database should add foreign
keys and compound uniqueness/indexes that include school ownership where
applicable. No global Partner, Offer, Redemption, Settlement, or Partner
reference record is proposed.

## Canonical entities

### Partner — MODIFY existing `Partners`

Required: `id`, `schoolId`, legal/business name, localized display name,
partner type, primary contact, status, status timestamps, and created/updated
actor references.

Optional: address, website, logo through Upload ownership, legal/registration
reference, notes, agreement reference/dates, and activation/suspension/closure
reasons.

The current optional `userId` is an explicit account link, not an implicit
login. A Partner is still a business entity, and only an explicitly
provisioned account with the Partner role/persona can use self-service.

### Partner account — explicit self-service link

The existing `Partners.userId` link is used for the current development
implementation. Provisioning is an authorized management command that checks
same-school ownership, the Partner role, conflicting links, and primary
persona state. Self-service resolves exactly one active Partner from the
authenticated user and school; it never trusts a client-provided Partner ID.
See [Partner self-service API architecture](partner-self-service-api.md).

### PartnerOffer — MODIFY existing `PartnerOffers`

Required: school/partner ownership, localized content, explicit status and
transition metadata, validity dates, one discount model, immutable approved
terms, eligibility policy, redemption limit policy, and approval/activation
actors.

The existing `isActive` must not remain the business source of truth. A version
or immutable terms snapshot is required so historical redemptions do not
change when an offer is edited.

### OfferEligibility — NEW

Recommended simple policy: an offer targets one or more audiences (`STUDENT`,
`PARENT`, `STAFF`) and optional school-defined grade/class/student constraints.
Eligibility is evaluated server-side and snapshotted on redemption. Do not
accept a free-form client rule expression.

### OfferRedemption — REPLACE/extend existing `OfferRedemptions`

Required: school, offer/version, eligible subject, actor/type, status
(`CONFIRMED`, `REVERSED`, optionally `CANCELLED`), idempotency key/request
hash, server-calculated benefit snapshot, school currency when money is
involved, timestamps, channel/NFC evidence, and reversal/adjustment linkage.

`currentRedemptions` becomes a derived/cache value protected by the same
transaction; redemption rows remain authoritative.

### PartnerHistory — NEW

User-facing business timeline with school, partner, event type, actor,
timestamp, related entity, before/after state, reason, and localized summary.
It is not a dump of technical AuditLogs.

### PartnerDocument — NEW

Join record for school, partner, upload, document type, visibility,
verification status, verified actor/time, and optional expiry. Upload ownership
and authorized download remain delegated to existing upload behavior.

### Settlement — NEW, blocked on Finance decision

Required after commercial decision: school, partner, period, currency, status,
immutable calculation version/totals, source/approval/payment actors and
timestamps, payment reference, reversal linkage, and unique scoped idempotency
and period constraints.

SettlementLine references the redemption/obligation event and snapshots the
approved calculation inputs. It never recomputes history from mutable offer
fields.

## Lifecycle state machines

### Partner

```text
PROSPECT → ONBOARDING → PENDING_APPROVAL → ACTIVE
                         ↘ REJECTED
ACTIVE ↔ SUSPENDED
ACTIVE → CLOSING → CLOSED
SUSPENDED → CLOSING → CLOSED
```

- `PROSPECT`: minimal lead; no offers or redemptions.
- `ONBOARDING`: profile/documents being collected; no redemptions.
- `PENDING_APPROVAL`: complete submission awaiting approval; no operations.
- `ACTIVE`: approved relationship; approved offers and redemptions allowed.
- `REJECTED`: onboarding declined; read-only history.
- `SUSPENDED`: temporary operational stop; no new offers/redemptions.
- `CLOSING`: exit review; outstanding settlement/reversal must be resolved.
- `CLOSED`: terminal normal state; read-only history and reconciliation.

Only explicit commands transition state. No automatic activation, auto-close,
or silent reopening is allowed.

### Offer

```text
DRAFT → PENDING_APPROVAL → APPROVED → ACTIVE → SUSPENDED
                              ↘ REJECTED
ACTIVE → EXPIRED
SUSPENDED → ACTIVE only through explicit reactivation
```

Expired offers cannot be reactivated by changing dates; create a new version.

### Redemption

```text
VALIDATED → CONFIRMED → REVERSED
                    ↘ CANCELLED only before confirmation if required
```

Validation is not a financial event. Confirmation creates the immutable
redemption snapshot and, only where approved, the financial obligation.

### Settlement

```text
OPEN → CALCULATED → PENDING_APPROVAL → APPROVED → PAID
                      ↘ REJECTED
APPROVED → DISPUTED → APPROVED or CANCELLED
PAID → PARTIALLY_REVERSED or REVERSED
```

Payment and ledger posting require Finance approval and separate permissions.

## Transaction boundaries

- Partner state command: one transaction for validation, state, required
  history, audit enqueue, and outbox event.
- Offer lifecycle command: one transaction for state, immutable terms/version,
  history, and notification event.
- Redemption: one transaction locks the offer/version, verifies partner and
  school status, evaluates eligibility, checks idempotency and limits, inserts
  the immutable redemption, updates any counter, creates an approved
  obligation, and writes history/outbox. Use row locking or serializable
  retry; never rely on an advisory availability endpoint.
- Reversal: one transaction for reversal, obligation adjustment, optional
  ledger reversal, history, and outbox event.
- Settlement calculation: one transaction snapshots eligible redemption lines
  and calculation version. Concurrent creation for the same school/partner/
  period is rejected by a database uniqueness constraint.
- Settlement approval/payment: separate transactions and permissions. Payment
  is idempotent and cannot mutate approved lines.

## Source-of-truth rules

- Redemption rows, not `currentRedemptions`, are historical truth.
- Offer version snapshots, not current offer fields, determine historical
  benefit/settlement calculations.
- Settlement lines, not a fresh query over mutable redemptions, determine a
  submitted settlement.
- Ledger journals/postings are accounting truth after Finance approval;
  Partner tables link to them but do not duplicate balances.
- PartnerHistory is the business timeline; AuditLogs record technical/security
  actions and actor context.

## Notifications

Use existing UserNotifications + OutboxEvents for actionable events only:
approval/rejection, activation/suspension/closure, offer approval/expiry,
redemption rejection when recovery is needed, settlement approval/dispute/
payment/reversal. Every event is school-scoped and idempotent.

## Architecture decisions

1. One `partner-management` backend module owns domain commands and reads.
2. It depends on existing auth, tenant, uploads, notification, NFC, and
   finance services; those modules remain infrastructure owners.
3. One shared application service handles Web and future mobile commands.
4. Mobile receives audience-specific read/command adapters, not a second
   redemption or settlement implementation.
5. No generic tenant bypass and no client-selected school context.
