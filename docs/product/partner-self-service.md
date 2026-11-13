# Partner Self-Service Product Contract

## Status

Implemented in Phase M4 for the existing Partner Management domain. This is a
Partner-facing read and redemption contract; it is not a second Partner
domain and it does not replace the school operator workspace.

## Product boundary

A Partner account is an explicitly provisioned school user with the `Partner`
role and `Partner` persona. The server resolves the account to exactly one
active Partner in the current school. The client never selects `partnerId` or
`schoolId` for self-service requests.

The self-service surface supports:

- own profile and school context;
- dashboard metrics;
- own active/history offers;
- own redemption history and redemption validation/confirmation;
- own settlement history and settlement details.

NFC remains a separate channel. The self-service API does not accept an NFC
identifier as a substitute for authentication or ownership validation.

## Operational rules

- The Partner must be active to use operational self-service actions.
- A missing account link is forbidden.
- Multiple active Partner links for one account are rejected as an ambiguous
  configuration.
- A Partner can read or mutate only records owned by the resolved Partner and
  school.
- Redemption confirmation is idempotent through the existing domain service;
  repeated requests cannot create a second redemption.
- Settlement calculation, approval, payment, reversal, and ledger posting are
  not Partner actions.
- An authorized school operator can pay an approved school-to-Partner
  settlement through the management API; the Partner only sees the resulting
  status and reconciliation data.

## Route summary

All routes are under `/api/v1` and return the standard `{ data }` or
`{ data, meta }` envelope.

| Route | Purpose |
| --- | --- |
| `GET /partners/me` | Own profile and school context |
| `GET /partners/me/dashboard` | Own offer, redemption, obligation, and settlement summary |
| `GET /partners/me/offers` | Own paginated offers |
| `GET /partners/me/offers/:offerId` | Own offer detail |
| `GET /partners/me/redemptions` | Own paginated redemption history |
| `POST /partners/me/redemptions/validate` | Validate a redemption request without confirming it |
| `POST /partners/me/redemptions` | Confirm a redemption through the shared service |
| `GET /partners/me/settlements` | Own paginated settlement history |
| `GET /partners/me/settlements/:settlementId` | Own settlement detail |

## Minimum mobile experience

Login, profile, dashboard, offers, redemption validation/confirmation, and
settlement history can now use the canonical self routes. Payment and NFC
scanning require later approved contracts and remain outside this phase.
