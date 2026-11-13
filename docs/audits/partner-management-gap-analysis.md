# Partner Management — Current-State and Gap Analysis

Status: **Discovery complete — implementation blocked by explicit commercial decisions**  
Date: 2026-08-25

## Scope and evidence

This is a read-only audit of the Backend, Frontend, Prisma schema, migrations,
mobile parity audit, existing documentation, authorization, tenant, finance,
notification, audit, upload, NFC, pagination, and DataTable patterns. No
production code, schema, migration, database record, seed, or UI was changed.

Primary evidence inspected:

- `nestjs-school-api-v1/prisma/schema.prisma`
- `nestjs-school-api-v1/prisma/migrations/20251225151644_initial_schema/migration.sql`
- `nestjs-school-api-v1/src/modules/platform/auth/`
- `nestjs-school-api-v1/src/common/tenant/`
- `nestjs-school-api-v1/src/common/finance/school-currency.ts`
- `nestjs-school-api-v1/src/modules/platform/audit-logs/`
- `school-dashboard/src/config/navigation/`
- `school-dashboard/src/components/ui/data-table/`
- `docs/audits/mobile-backend-gap-verification.md`

## Confirmed current state

### Existing persistence

The current schema contains three partner-related models:

| Model | Current fields/capability | Classification |
| --- | --- | --- |
| `Partners` | Required `schoolId`, required `userId`, business name/type, contacts, address, logo, `Active/Inactive/Suspended`, optional commission rate and contract dates | **MODIFY** |
| `PartnerOffers` | School and partner ownership, localized title, description, percentage/fixed discount fields, validity dates, maximum/current redemptions, `isActive` | **MODIFY** |
| `OfferRedemptions` | School, offer, student, timestamp, notes | **REPLACE** with a richer append-only redemption record while preserving/backfilling valid data |

There is no active Partner controller, service, DTO, repository, frontend
route, frontend API client, settlement model, partner history model, partner
document link, offer eligibility model, reversal model, or partner-specific
notification workflow. The migration creates the three tables and indexes but
does not create business behavior.

The current `Partners.userId` comment says “Partner's user account”. This
forces an account at creation time even though no partner authentication or
portal exists. It is not a safe product contract.

### Tenant and authorization

- The active convention is `@Auth(...)`, `@CurrentSchool()`,
  `SchoolScopeGuard`, `TenantAuthorizationService`, and Prisma tenant
  extensions.
- `PermissionGuard` grants explicit permission bypass only to company-level
  `SUPERADMIN` and `ITSUPPORT`; school Admin/Manager roles do not implicitly
  receive module permissions.
- `schoolId` is required on all three existing partner tables. Partner,
  offer, redemption, document, history, settlement, and notification records
  should remain school-scoped. No Partner reference is justified as global.
- Every command must derive the effective school from the server context and
  verify every referenced partner, offer, student, upload, account, and
  ledger record belongs to that school. A client-provided school ID is never a
  trust boundary.

### Finance and currency

The school owns one configured currency through `SchoolSettings.currency` and
`resolveSchoolCurrency()`. The existing helpers reject unsupported codes and
prevent changing currency after financial activation. Ledger journals already
carry `schoolId`, `currency`, source identity, source event, idempotency, and
reversal linkage. Ledger accounts are school-scoped.

Partner amounts must therefore use `amount + currency`, where currency is
resolved server-side from the school. Partner requests may omit currency or
echo it for display validation; they may not select a different currency.
No currency-specific amount fields and no multi-currency settlement are
proposed.

The current system does not establish whether a redemption creates money owed
by the school to the partner, by the partner to the school, or no financial
obligation. This is a blocking Finance/Product decision.

### Reusable infrastructure

| Need | Existing capability | Proposed use |
| --- | --- | --- |
| Authentication/permissions | `@Auth`, JWT context, permission catalog | Reuse; add capability permissions only |
| Tenant scope | `@CurrentSchool`, `SchoolScopeGuard`, tenant Prisma extension | Reuse; no bypass |
| School currency | `resolveSchoolCurrency`, `assertCurrencyMatches` | Reuse inside financial transactions |
| Idempotency | `IdempotencyKeys`, existing wallet/fee patterns | Reuse for redemption and settlement commands |
| Audit | `AuditLogsService` and `AuditLogs` | Technical/security audit; do not use it as the only business timeline |
| Reliable delivery | `OutboxEvents`, notification service/jobs | Reuse for justified notifications |
| Files | `Uploads`, media/file ownership checks | Reuse; add a Partner document relation rather than copying files |
| Accounting | `LedgerJournal`, `LedgerPosting`, school LedgerAccount | Reuse only after accounts and obligation direction are approved |
| Lists | Backend pagination DTOs; frontend `DataTable`, pagination, loading/empty/error components | Reuse |
| NFC | Existing NFC tags/device/usage flows | Treat as identity/input only; do not duplicate NFC infrastructure |

## Missing or unsafe capabilities

1. No onboarding or approval workflow exists; partners are created directly as
   active in the current schema default.
2. `PartnerStatus` has no prospect, onboarding, pending-approval, closed, or
   rejected semantics and is not enough for safe commands.
3. `PartnerOffers.isActive` is not a lifecycle state and has no activation
   approval, suspension reason, eligibility, or immutable versioning.
4. `discountPercent` and `discountAmount` allow ambiguous or simultaneous
   discount models. The server must enforce exactly one approved model per
   offer version.
5. `currentRedemptions` is a mutable counter without a concurrency boundary;
   it cannot be the sole source of truth.
6. Redemptions have no actor, eligibility snapshot, idempotency key, status,
   reversal link, price/discount snapshot, currency, or settlement linkage.
7. There is no Settlement, SettlementLine, Adjustment, Reversal, or
   reconciliation model.
8. There is no partner business history. Audit logs alone are not a stable
   user-facing timeline and currently do not carry an explicit schoolId field;
   school filtering is derived through the user relation.
9. There is no API or UI navigation for Partners. The current admin navigation
   contains finance, NFC, complaints, and other domains but no Partner entry.
10. The mobile parity audit correctly records the partner dashboard and
    settlements as missing and offers/redemptions as persistence-only.

## Existing data impact

No live production data was migrated in this phase. For development data, an
implementation migration must first audit:

- partners with missing/deleted users;
- duplicate partner rows per school/business identity;
- offers with both discount fields or invalid dates;
- offers whose partner belongs to a different school;
- redemptions whose offer/student/school links disagree;
- counter values versus redemption rows.

Valid rows should be preserved and mapped into the canonical records. Invalid
rows should be quarantined or reported for explicit repair; they must not be
silently assigned a financial meaning.

## Adversarial security review

| Risk | Impact | Required prevention |
| --- | --- | --- |
| Cross-school partner/offer read | Data leakage | Effective-school filter plus relation ownership checks on every query |
| IDOR on redemption/settlement | Financial and privacy compromise | Resolve the full aggregate in school scope; never trust IDs independently |
| Client-supplied amount/discount/currency | Amount manipulation | Recalculate server-side; resolve school currency; snapshot approved terms |
| Partner status bypass | Suspended/closed partner continues operations | State machine in the application service and transaction |
| Offer replay/duplicate redemption | Over-redemption or duplicate obligation | Scoped idempotency key, unique business key, locked offer/version row |
| Concurrent last redemption | Exceeds offer limit | Transactional row lock/serializable retry and authoritative redemption count |
| Duplicate settlement | Double payment | Unique period/partner scope and idempotent creation/payment commands |
| Settlement manipulation | Unauthorized payment | Separate view/manage/approve/pay permissions and immutable approved lines |
| Unauthorized history | Contract/privacy leakage | School scope plus capability permission; redact technical metadata |
| Attachment leakage | Document exposure | Signed/authorized upload reads tied to Partner and school |
| Notification replay | Duplicate or cross-school alerts | Outbox idempotency scoped by school and aggregate event |

## Recommended implementation order

1. Resolve the decision register, especially financial direction and partner
   account ownership.
2. Add additive domain foundation: enums, partner profile extensions,
   offer lifecycle/version/eligibility, redemption, history, documents, and
   settlement placeholders with constraints.
3. Implement Partner onboarding/profile/approval and history first.
4. Implement offer management and eligibility validation.
5. Implement redemption with real PostgreSQL concurrency and idempotency
   tests before exposing mobile commands.
6. Implement settlement only after Finance approves the obligation and ledger
   mapping; include approval, payment, reversal, and reconciliation.
7. Add permission-driven Web workspace and only then mobile adapters using the
   same application services.
8. Run security, tenant, concurrency, currency, API contract, and browser E2E
   closure verification.

## Decision status

This blueprint is **BLOCKED** for implementation of financial settlement until
the decisions marked `NEEDS FINANCE DECISION` and `NEEDS PRODUCT DECISION` in
the canonical documents are approved. Non-financial foundation work can be
implemented after product approval of the lifecycle and account model.
