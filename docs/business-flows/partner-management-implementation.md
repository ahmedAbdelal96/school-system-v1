# Partner Management Business Flows

## Partner onboarding

Staff create a school-scoped prospect, complete onboarding data, submit it, approve it, and explicitly activate it. Suspended or closed partners cannot start new commercial operations. Every mutation writes a PartnerHistory timeline entry, an AuditLog entry where applicable, and an Outbox event for lifecycle notifications.

## Offer and redemption

An offer is created as a draft, submitted, approved, and activated. The server validates the benefit model, validity dates, partner state, audience, school ownership, and offer status. Student, parent, and staff subjects are checked against the same school; parent eligibility also requires a parent-child link.

Redemption is validated, then confirmed in one serializable transaction. The offer row is locked before checking the remaining limit. The response stores the immutable commercial snapshot and idempotency key. A financial obligation is created only for an explicitly directional offer.

## Settlement

Open obligations are selected by partner, direction, and period. Calculation creates one settlement and immutable lines; an obligation cannot appear in another settlement. Approval is available to authorized staff. Payment is deliberately fail-closed until Finance provides the exact Ledger account mapping.
