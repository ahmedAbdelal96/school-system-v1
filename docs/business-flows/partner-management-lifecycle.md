# Partner Management Lifecycle and Business Flows

## Status

Both the NestJS backend domain and the complete production-grade frontend workspace (`school-dashboard/src/features/partner-management`) are fully implemented and active.

## What is a Partner?

A Partner is an external business entity that has an explicit commercial or
benefit relationship with one school. A Partner is not a user, student, parent,
or global catalog record. The relationship is school-owned and all operations
are scoped to that school.

## Actors and capabilities

The permission catalog is capability-based; role names are not sufficient.

| Capability | School management | Operations | Finance | Partner account |
| --- | --- | --- | --- | --- |
| Create/submit partner | Recommended | Optional | No | No |
| View profile/documents | Yes | Yes | Read as needed | Own profile only |
| Approve/activate/suspend/close | Yes, explicit approval | No by default | No by default | No |
| Manage offers | Yes | Yes if granted | Read | No |
| Validate/redeem | Yes/Operations | Yes | No | Own eligible offers only |
| View redemption history | Yes | Yes | Settlement scope | Own scope only |
| Calculate/approve settlement | View/manage split | No | Yes | No |
| Pay/reverse settlement | No | No | Separate Finance capability | No |
| View business history | Yes | Yes | Relevant scope | Own self-service projection |

Recommended permissions:

```text
partners:create
partners:view
partners:manage
partners:approve
partners:documents:view
partners:documents:manage
partners:offers:view
partners:offers:manage
partners:offers:approve
partners:redemptions:view
partners:redemptions:validate
partners:redemptions:reverse
partners:history:view
partners:settlements:view
partners:settlements:calculate
partners:settlements:approve
partners:settlements:pay
partners:settlements:reverse
partners:self:view
partners:self:dashboard:view
partners:self:offers:view
partners:self:redemptions:view
partners:self:redemptions:validate
partners:self:settlements:view
```

The self permissions are separate from operator permissions. Platform bypass
remains limited to existing company-level operators and does not bypass the
Partner ownership resolver.

The implemented self-service routes and their response boundary are documented
in [Partner self-service product contract](../product/partner-self-service.md).

## Onboarding flow

1. Authorized staff creates a Prospect with business name, type, primary
   contact, and source notes.
2. Staff completes profile, contact, address, optional agreement details, and
   required documents.
3. Staff submits for approval. Server validates required fields, document
   status, school ownership, and duplicate business identity.
4. Approver reviews and approves or rejects with a reason.
5. Activation is explicit and records actor/time. Incomplete partners cannot
   become active.
6. Suspension or closure is explicit and produces business history and audit.

Duplicate protection should use a normalized school-scoped identity policy:
business registration number where available, otherwise normalized name plus
verified contact with an explicit duplicate-review path. Email alone is not a
universal identity.

## Offer flow

1. Authorized staff creates a Draft offer owned by an Active Partner.
2. Server validates one discount model, valid dates, eligibility, limits,
   localized content, and school/partner ownership.
3. Offer is submitted and approved according to school policy.
4. Activation locks an immutable terms version.
5. During validity, the offer can be read and redeemed only while Partner and
   Offer are operational.
6. Suspension stops new redemptions; expiry is calculated in school timezone.

## Redemption flow

```text
Identify subject → Validate offer → Validate eligibility → Lock limit row
→ Check idempotency → Confirm redemption → Create obligation if applicable
→ Write history/outbox → Return immutable receipt
```

The subject may be a student, parent, or staff member only when the approved
offer eligibility policy allows it. A parent request validates the selected
student-child link. NFC may supply identity or device evidence, but never
bypasses Partner/Offer/School checks.

The request includes an idempotency key. The server stores a request hash and
returns the original result for a safe retry. A changed request with the same
key is rejected. Concurrent redemptions lock the offer/version row or use
serializable retry so limits cannot be exceeded.

The permanent snapshot includes partner, offer version, school, subject,
actor/channel, eligibility result, terms, benefit, currency when relevant,
timestamp, and idempotency identity. Existing attendance, finance, and
student records are not rewritten.

## Financial flow — unresolved decision boundary

```text
Redemption → Financial Obligation → Settlement Line → Settlement
→ Payment → Ledger Journal/Postings → Reversal/Adjustment
```

The repository does not define whether a redemption creates money owed by the
school to the Partner, by the Partner to the school, or no financial
obligation. The following are mandatory Finance/Product decisions:

1. Who owes whom?
2. Is commission a percentage of a school-funded discount, partner-funded
   benefit, service fee, or another model?
3. What is the gross/base amount when a redemption is not a school sale?
4. Who approves commercial terms and settlement?
5. Which existing school LedgerAccounts represent payable/receivable,
   revenue, discount, and cash/bank?

Recommended default: support non-financial offers, but keep financial
redemption disabled until one direction, calculation, and Finance-approved
accounts are defined. Do not infer accounts from `commissionRate`.

## Settlement flow after approval

1. Finance selects school, Partner, and a closed settlement period.
2. Server snapshots confirmed, non-reversed eligible redemptions not already
   settled.
3. System calculates immutable lines using the approved commercial version and
   school currency.
4. Finance reviews and approves; operational users cannot approve their own
   settlement unless explicitly allowed.
5. Payment records external reference, timestamp, actor, and idempotency key.
6. Ledger entries are written atomically with the financial event.
7. Corrections use adjustment/reversal records and reversing entries; history
   is never edited or deleted.

## Suspension, closure, and exit

- Suspension blocks new offer activation and redemption immediately while
  keeping authorized reads, history, reversals, and reconciliation available.
- Closing blocks new commercial operations and requires an outstanding
  settlement/reversal review.
- Closed is terminal for normal operations. A new relationship requires a new
  Partner or explicitly approved reopen policy; do not silently reactivate.

## Notifications and history

Business history shows state changes, offer lifecycle events, redemptions,
settlement events, adjustments, reversals, and exit. Each event includes actor,
timestamp, event type, related entity, reason, and before/after state where
meaningful. Technical request IDs, authorization failures, and retries remain
AuditLogs data.

## Testable acceptance criteria

- Cross-school Partner, Offer, Redemption, Document, and Settlement IDs are
  rejected without disclosure.
- Approval/activation/suspension/closure/redemption/settlement commands need
  their explicit capability permission.
- Approval requires the required profile and document state.
- Inactive/suspended/closed Partners and expired/suspended Offers cannot create
  new redemptions.
- Reusing an idempotency key with the same payload returns the original result;
  a changed payload is rejected.
- Concurrent last-limit redemptions never overbook.
- Confirmed redemptions contain immutable terms and eligibility snapshots.
- Settlement creation for one school/Partner/period cannot duplicate.
- Payment and reversal are idempotent and do not edit approved lines.
- Every financial amount uses the school's configured currency.
- Owner-facing views exclude management-only financial/security metadata.
- Arabic/English and RTL/LTR loading, empty, error, forbidden, and partial
  states are covered in browser E2E.

## Decision register

| Decision | Status | Why it matters | Recommendation/consequence |
| --- | --- | --- | --- |
| Partner is school-scoped | DECIDED | Tenant boundary | Non-null `schoolId` on every domain record. |
| Partner requires login | NEEDS PRODUCT DECISION | Changes account/security model | Default: no portal; account optional. |
| Partner states | RECOMMENDED | Controls operations | Prospect → Onboarding → Pending Approval → Active, Rejected, Suspended, Closing, Closed. |
| Offer discount model | NEEDS PRODUCT DECISION | Determines redemption math | One percentage/fixed/benefit model per version. |
| Eligibility | RECOMMENDED | Prevents arbitrary access | Student/Parent/Staff plus constrained school rules. |
| Redemption creates money | NEEDS FINANCE DECISION | Determines obligations/ledger | Financial mode disabled until direction is approved. |
| Who owes whom | NEEDS FINANCE DECISION | Determines payable/receivable | Explicit per commercial agreement. |
| Ledger accounts | NEEDS FINANCE DECISION | Prevents fabricated accounting | Finance maps events to existing school accounts. |
| Settlement period/approval | NEEDS PRODUCT/FINANCE DECISION | Determines reconciliation | Closed periods; separate calculate/approve/pay. |
| Reopen Closed | NEEDS PRODUCT DECISION | Affects audit/contracts | Recommend terminal Closed; create a new relationship. |
| Parent/Student/Staff redemption | RECOMMENDED | Defines audience | Allow only through eligibility; validate parent-child links. |
