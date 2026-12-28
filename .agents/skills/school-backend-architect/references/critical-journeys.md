# Critical journey probes

Use for changes or reviews touching the relevant journey. These are regression probes, not a claim that the latest checkout is defective. Inspect the current implementation and reproduce suspected failures before declaring their runtime impact.

## Payments and wallet

- External callbacks fail closed when authentication configuration is absent, including outside production; local simulation must be explicit, isolated, and impossible to enable accidentally in a deployed environment. Follow the provider's actual signing contract; do not assume all providers sign the raw body.
- Bind verified provider event, merchant account, intent, amount, currency, transaction status and provider reference before posting. Reject or reconcile mismatches; never overwrite a confirmed state with an out-of-order failure. Keep secrets and sensitive payloads out of logs.
- Persist state and accounting changes atomically; prove duplicate/reordered callbacks, retries, expired intents, concurrent settlement, changed balances, reconciliation and failure recovery with real HTTP and the existing local PostgreSQL environment where appropriate. Mocked signatures do not prove authentication.
- Every writer of a wallet balance, including refunds and corrections, shares the same lock/atomic-update boundary. Use decimal-safe values through calculation and posting; verify concurrent mixed writes and idempotency-key reuse with different payloads.

## Admission, placement and promotion

- Use the same authoritative academic-year enrollment and class capacity policy across admission, placement, transfers and promotion. Recheck and lock the shared capacity boundary within the transaction. Test two simultaneous writers for the last seat, cross-path races and future versus current-year enrollment.
- Distinguish validated eligibility from an explicit, authorized, reasoned override; preserve historical placement and audit. An unimplemented policy must fail safely and be communicated clearly.

## Transport and notification truth

- Starting/ending trips, location updates, boarding and offline sync must represent persisted, authorized state; never return a success for mock or no-op behavior. Check actor, school, assigned trip and child relationship at HTTP and socket boundaries, not merely possession of an ID.
- A notification is delivered only after the configured provider confirms the appropriate stage. A stub, queue insertion or log entry is not delivery. Separate queued, attempted, delivered, failed and retry/reconciliation states where the provider supports them. Exercise scheduled and immediate paths and worker failure recovery.

## Evidence

For each affected invariant, record the concrete path, code/behavior evidence, test and scope. Add focused tests for the failure mode, including denied access and concurrency, using the owner's existing local seed/test environment. Identify the target before data-changing operations. Unit-only checks are not proof of database serialization or real provider integration.
