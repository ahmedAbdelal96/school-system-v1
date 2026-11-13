# Partner Management Backend Implementation

Status: implemented for the development backend; settlement payment remains intentionally blocked by missing Finance Ledger account mapping.

## Boundary

Partner Management is one bounded domain under `src/modules/engagement/partner-management/`. A partner is a school-scoped business entity and does not require a user account. The legacy `userId` column is optional for development compatibility and is not used for authentication.

The domain owns partners, offers, redemptions, business history, partner documents, financial obligations, and settlements. It reuses the existing `Uploads`, `OutboxEvents`, `AuditLogs`, Prisma tenant context, and school currency resolver.

## Security rules

Every endpoint requires authentication, an explicit capability permission, and school scope. Every service query includes the effective `schoolId`; entity relationships are checked again server-side. Client `schoolId`, actor, currency, and financial totals are not trusted.

Permissions are capability-based: `partners:create`, `partners:view`, `partners:manage`, `partners:approve`, document, offer, redemption, history, and settlement capabilities. They are seeded in both standard and Egypt seed catalogs; they are not implicitly granted by the Partner module.

## Lifecycle and snapshots

Partners move explicitly through `PROSPECT`, `ONBOARDING`, `PENDING_APPROVAL`, `ACTIVE`, `SUSPENDED`, and `CLOSED`, with rejected/closing states available for future administrative workflows. Offers use `DRAFT`, `PENDING_APPROVAL`, `APPROVED`, `ACTIVE`, `SUSPENDED`, `EXPIRED`, and `REJECTED`. Active offer terms are immutable.

Redemption creation locks the offer row with PostgreSQL `FOR UPDATE` inside the transaction. It counts confirmed redemption rows, not the mutable counter, and records an offer-version and benefit snapshot. Idempotency is unique per school and request hash conflicts are rejected; concurrent uniqueness conflicts are converted into the original logical result or a safe conflict. Reversal changes status, financial obligation, history, and outbox event together through a guarded transaction.

## Financial boundary

An obligation records `SCHOOL_TO_PARTNER`, `PARTNER_TO_SCHOOL`, or `NONE`, amount, school currency, and an immutable calculation snapshot. Currency is resolved with `resolveSchoolCurrency()`; the client cannot select it. Settlements have immutable period/direction/currency/totals and settlement lines reference obligations with a uniqueness constraint preventing reuse.

Settlement calculation and approval are implemented. Payment fails closed until an approved mapping from Partner obligations to existing `LedgerAccount`/`LedgerJournal` accounts is supplied. No account or posting semantics were invented. Paid-settlement reversal likewise remains behind that Finance boundary.

## Migration safety

Development identity was verified as database `smart_school_system` on `localhost`; existing partner, offer, and redemption counts were zero. Migration `20260825180000_partner_management_foundation` is additive for Partner tables and fields and was applied without resetting the schema. Existing unrelated migration drift was not rewritten.
