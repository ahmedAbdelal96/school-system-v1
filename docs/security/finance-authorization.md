# Finance Authorization

All finance routes require authentication, an allowed finance role, and resolved school scope. Account, period, mapping, readiness, and manual-journal operations add explicit permissions:

- `finance:accounts:read|manage`
- `finance:periods:read|manage|reopen`
- `finance:mappings:read|manage`
- `finance:readiness:read`
- `finance:manual-journals:post`

Server validation rejects cross-school account IDs, mappings, periods, journals, and source records. Reopen and manual posting are higher-risk actions and are audited. UI controls are convenience only; guards and service checks remain authoritative.
