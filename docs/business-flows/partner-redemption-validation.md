# Partner Redemption Validation and Confirmation

## Actors

- Partner account: validates and confirms its own eligible offer usage.
- School operator: may use the existing management redemption workflow when
  separately authorized.
- Server: resolves Partner ownership and enforces all business rules.

## Flow

```text
Authenticated session
  -> resolve one active Partner in the school
  -> verify Partner and offer ownership/status
  -> verify subject and eligibility
  -> validate request (no side effect)
  -> confirm with idempotency key
  -> lock offer/limit row
  -> re-check eligibility and usage limit
  -> write immutable redemption, history, and outbox event
  -> return receipt
```

Validation is not a redemption. Confirmation must use the shared
`PartnerManagementService` transaction and may not be implemented as a direct
client-side counter update.

## Failure behavior

- Missing or ambiguous Partner link: reject before offer access.
- Foreign offer or subject: reject without disclosure or mutation.
- Inactive Partner or unavailable offer: reject.
- Reused idempotency key with the same request: return the original result.
- Reused key with a changed request: reject as a conflict.
- Concurrent last-use requests: one succeeds; the other receives a capacity or
  usage conflict; occupancy never exceeds the configured limit.

NFC evidence is not accepted by these routes as an ownership bypass. A future
NFC adapter must resolve identity and then call the same validation boundary.
