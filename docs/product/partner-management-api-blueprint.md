# Partner Management API and Web Blueprint

Status: **Proposed contracts — no routes implemented**

## Contract conventions

- Global prefix remains `/api/v1`.
- All routes are authenticated unless explicitly stated otherwise.
- School-scoped routes use the existing `@Auth`, `@CurrentSchool`,
  `SchoolScopeGuard`, `TenantAuthorizationService`, and Prisma tenant
  conventions. The server resolves school context.
- IDs are UUIDs. Unknown or cross-school IDs use the existing safe not-found/
  forbidden convention and do not reveal another school's ownership.
- Lists use the existing pagination DTO/envelope and localized pairs such as
  `name/nameAr` and `title/titleAr`.
- Mutation commands accept an idempotency key where stated. The server stores a
  request hash and returns the prior response for the same key/payload.
- Money uses existing decimal-safe amount responses plus server-resolved
  `currency`. Clients cannot select a different school currency.

## Partners

| Method | Route | Permission | Purpose |
| --- | --- | --- | --- |
| GET | `/partners` | `partners:view` | Paginated school-scoped search/filter |
| POST | `/partners` | `partners:create` | Create Prospect/Onboarding profile |
| GET | `/partners/:id` | `partners:view` | Profile and status |
| PATCH | `/partners/:id` | `partners:manage` | Edit allowed profile fields |
| POST | `/partners/:id/submit` | `partners:manage` | Validate and submit onboarding |
| POST | `/partners/:id/approve` | `partners:approve` | Approve with reason |
| POST | `/partners/:id/activate` | `partners:approve` | Explicit activation |
| POST | `/partners/:id/suspend` | `partners:manage` | Suspend with reason |
| POST | `/partners/:id/close` | `partners:approve` | Close after exit checks |
| GET | `/partners/:id/history` | `partners:history:view` | Paginated business timeline |
| GET | `/partners/:id/documents` | `partners:documents:view` | Authorized documents |
| POST | `/partners/:id/documents` | `partners:documents:manage` | Link an owned upload |
| DELETE | `/partners/:id/documents/:documentId` | `partners:documents:manage` | Remove link only |

Create/update requests must not contain trusted `schoolId`, server-owned
status, actor, approval, or activation fields.

## Offers

| Method | Route | Permission | Purpose |
| --- | --- | --- | --- |
| GET | `/partners/:id/offers` | `partners:offers:view` | List partner offers |
| POST | `/partners/:id/offers` | `partners:offers:manage` | Create Draft version |
| GET | `/partner-offers/:id` | `partners:offers:view` | Read offer/terms |
| PATCH | `/partner-offers/:id` | `partners:offers:manage` | Edit Draft only |
| POST | `/partner-offers/:id/submit` | `partners:offers:manage` | Submit for approval |
| POST | `/partner-offers/:id/approve` | `partners:offers:approve` | Approve terms |
| POST | `/partner-offers/:id/activate` | `partners:offers:approve` | Activate offer |
| POST | `/partner-offers/:id/suspend` | `partners:offers:manage` | Stop redemptions |
| GET | `/offers/available` | audience-specific permission | Eligible active offers |

The audience route uses authenticated subject/parent-child context and never
trusts a client school ID.

## Redemption

| Method | Route | Permission | Purpose |
| --- | --- | --- | --- |
| POST | `/partner-offers/:id/redemptions/validate` | `partners:redemptions:validate` | Read-only eligibility check |
| POST | `/partner-offers/:id/redemptions` | `partners:redemptions:validate` | Confirm with idempotency |
| GET | `/partner-redemptions` | `partners:redemptions:view` | Filtered school list |
| GET | `/partner-redemptions/:id` | `partners:redemptions:view` | Immutable detail |
| POST | `/partner-redemptions/:id/reverse` | `partners:redemptions:reverse` | Reverse with reason |

Requests may include subject identity, channel, optional NFC evidence, and
`idempotencyKey`. They may not include authoritative discount, gross/net
amount, school, or currency values.

## Settlements — after Finance decision

| Method | Route | Permission | Purpose |
| --- | --- | --- | --- |
| GET | `/partner-settlements` | `partners:settlements:view` | Period/status/partner list |
| POST | `/partner-settlements/calculate` | `partners:settlements:calculate` | Snapshot eligible lines |
| GET | `/partner-settlements/:id` | `partners:settlements:view` | Summary and lines |
| POST | `/partner-settlements/:id/approve` | `partners:settlements:approve` | Approve immutable calculation |
| POST | `/partner-settlements/:id/pay` | `partners:settlements:pay` | Record payment/ledger event |
| POST | `/partner-settlements/:id/reverse` | `partners:settlements:reverse` | Reverse/adjust paid settlement |

These remain specification-only until obligation direction and ledger account
mapping are approved.

## Proposed permissions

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
```

Names should be reconciled with the existing permission catalog before seeding.
No school Admin/Manager role receives these implicitly; existing platform
bypass behavior remains unchanged.

## Core response contracts

### Partner summary

```json
{
  "id": "uuid",
  "schoolId": "server-resolved-uuid",
  "businessName": "Example Partner",
  "displayName": "Example Partner",
  "partnerType": "SERVICE",
  "status": "ACTIVE",
  "primaryContact": { "name": "...", "email": "...", "phone": "..." },
  "offersCount": 0,
  "openSettlementCount": 0,
  "createdAt": "ISO-8601",
  "updatedAt": "ISO-8601"
}
```

### Redemption receipt

```json
{
  "id": "uuid",
  "status": "CONFIRMED",
  "partnerId": "uuid",
  "offerId": "uuid",
  "subject": { "type": "STUDENT", "id": "uuid", "displayName": "..." },
  "benefitSnapshot": { "model": "PERCENTAGE", "value": "10.00" },
  "currency": "EGP",
  "redeemedAt": "ISO-8601",
  "reversible": true
}
```

`currency` is present for financial offers and is always server-resolved.

## Web workspace

Add one permission-driven Admin navigation entry, not separate Partner and
Settlement products:

1. Partners list: search, lifecycle/type/status filters, pagination, create,
   loading/empty/error/forbidden states.
2. Partner profile: identity, contacts, documents, approval, offers,
   redemptions, settlements, and history sections by permission.
3. Offers: lifecycle filters, localized form, eligibility, validity, limits,
   and confirmation dialogs.
4. Redemption operations: validate/confirm flow with success, conflict,
   already-used, expired, and suspended states.
5. Settlements: Finance-only period selection, calculation review, approval,
   payment, reconciliation, and reversal.
6. History: actor/time/reason timeline with related entity links.

Use existing React Query, DataTable, pagination, shared forms/dialogs,
permission hooks, message namespaces, and RTL/LTR primitives. Do not expose
raw enum keys as the only visible label or create a mobile-only business form.

## Mobile readiness

Mobile consumes the same application services and school-scoped read models.
The current canonical read and redemption contracts are documented in
[Partner self-service](partner-self-service.md). Mobile must not contain
separate discount or settlement logic. NFC scanning and settlement payment
remain separate deferred contracts.

## Validation and error matrix

| Condition | Result |
| --- | --- |
| Missing/invalid UUID | `400` |
| Cross-school reference | Existing safe `404`/`403` convention |
| Missing capability | `403` |
| Invalid state transition | `409` |
| Incomplete onboarding/offer | `400` |
| Expired/suspended offer | Domain conflict |
| Same idempotency key and hash | Original result |
| Same key, different hash | `409` |
| Concurrent limit/settlement conflict | `409`, no partial writes |
| Currency mismatch | `400` |
| Already reversed/paid/closed | `409` |

## Required verification suites

- Unit: states, validation, duplicate identity, eligibility, currency,
  permissions.
- Integration: tenant relations, history/outbox/idempotency atomicity.
- PostgreSQL concurrency: last offer limit, duplicate redemption, concurrent
  settlement, payment/reversal race.
- Security: IDOR, cross-school documents, parent-child subject restrictions,
  capability separation, platform bypass boundaries.
- Contract: envelopes, decimal/currency/date fields, localization, safe errors.
- Browser E2E: onboarding → approval → offer → redemption → settlement view
  and reversal in Arabic/English and RTL/LTR.
