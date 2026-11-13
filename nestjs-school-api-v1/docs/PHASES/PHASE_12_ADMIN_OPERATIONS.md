## Phase 12 – Admin Operations

Purpose: Operational telemetry, limits, and feature toggles.

### Models

AuditLogs, RateLimits, Devices, NfcTags, NfcDeviceActivation, AppUsageLogs, SchoolSettings, SchoolModule

### Modules

Audit, RateLimit, Device/NFC, Usage, Settings, SchoolModule toggles

### Build Sequence

1. AuditLogs writing from critical actions
2. RateLimits (user/school scoped)
3. Devices/NFC provisioning + activation flows
4. AppUsageLogs (aggregates)
5. School settings and module toggles (feature flags)

### Exit Criteria

- Auditing and limits in place; features toggleable per school

### Verification

- Toggle module → endpoints gated; rate limit triggers; audit entries present
