# Uploads Active-Content and Permission Precedence Corrections Specification

## Security invariants

1. An uploaded HTML, SVG, or other browser-active payload must never execute under the dashboard origin when uploaded by an untrusted school user.
2. The server must decide whether a file is previewable from validated content/category metadata; client MIME and extensions are never authority.
3. Verified PDF and image previews remain authenticated and school/owner scoped. Unsafe or unsupported content is attachment-only with `X-Content-Type-Options: nosniff` and private/no-store caching.
4. Role defaults are not the same as explicit per-user authorization decisions. Explicit deny overrides role default, explicit grant is preserved, and absent decisions inherit the role default.
5. Role changes and unrelated permission assignments cannot silently re-enable denied upload actions or erase approved custom upload grants.
6. Permission changes invalidate sessions/tokens according to the existing identity architecture and are observable through real HTTP authorization.

## Acceptance matrix

| Area | Acceptance |
|---|---|
| Active content | HTML/SVG or MIME-mismatched active content is rejected or stored only as attachment-only content; no script marker executes in Chromium under the dashboard origin |
| Safe preview | Valid PDF and image bytes remain viewable through authenticated content routes; private and cross-school policy remains enforced |
| Headers | Unsafe delivery includes attachment disposition, `X-Content-Type-Options: nosniff`, and private/no-store cache controls |
| Permissions | Account defaults, explicit deny, explicit grant, role switch, unrelated assignment, revocation, and token/session invalidation are tested with real DB and HTTP |
| Migration | Already-applied migration remains untouched; any schema/data transition is additive, guarded, and preserves explicit decisions |
| Delivery | Backend and frontend quality gates run; actual Chromium workflow passes; docs and risk watchlist cite exact evidence |
