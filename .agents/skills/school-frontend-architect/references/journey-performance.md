# Journey usability, accessibility and performance

Use for screen, workflow or performance work. Apply the project's design system and the product journey skill; verify what the current code actually does rather than assuming every feature slice or shared component exists.

## Make the task easy

- Identify the actor, real school task, entry and exit, frequency, device, permissions, time pressure, and the single next action. Show known school/year context, meaningful defaults and only needed fields; preserve input after errors. Use real Arabic school vocabulary and equivalent English.
- Design around actual operational content and the decision the person must make, not generic dashboard decoration. Use hierarchy, density and domain tokens intentionally; critique a screenshot against the real brief and existing design system. Keep action wording consistent from button through result, and explain errors and empty states with a concrete next step.
- Handle applicable loading, empty, filtered, error/retry, denied and stale states with a clear path forward. Destructive or finalized changes need appropriate confirmation/reversal. Never show placeholder data, a fabricated zero or success before the server confirms the authoritative result.
- Respect keyboard order, visible focus, labels, accessible names, announcements, focus return and reduced motion. Test modal/combobox/table behavior with keyboard and appropriate assistive technology where feasible; native controls first. Keep RTL/LTR, mixed-direction values and 44px touch targets usable.
- Financial totals, balances and currency are server authoritative. Do not calculate payable values with client floating point or silently default a missing currency. Retries for mutations require backend idempotency and a stable operation key; uncertain outcomes need a status/recovery path.
- On logout, identity, school, persona or permission changes, verify sensitive cached data cannot appear in the next session. Query keys and invalidation must match the actual isolation boundary; avoid broad shared caches for private data.

## Make it fast, then prove it

- For a reported slowdown, establish a reproducible route, actor, locale, viewport, dataset, environment and baseline before optimization. Measure the user's critical path (initial usable content, interaction completion, and relevant API/DB time); report before/after, method and limitations. Do not invent latency budgets or claim improvements without measurement.
- Find the longest dependency chain. Parallelize independent work only when authorization and consistency permit; bound and paginate server queries, remove N+1, avoid repeated requests, and load heavy charts/editors only when needed. Preserve errors and avoid unbounded prefetching.
- Minimize client boundaries and unnecessary JavaScript, choose server/client rendering for the real data and interaction needs, and use caching only with explicit tenant, actor, permission, freshness and invalidation rules. Avoid unnecessary re-renders after profiling; do not add memoization blindly.
- For meaningful UI changes, inspect the real journey in Arabic and English at desktop, tablet and mobile sizes when environment permits. Exercise the primary action, keyboard focus, slow/error/empty cases, no-permission and stale recovery. Capture evidence; record blocked checks and do not claim visual verification without it.

## Further reference

- [Vercel React and Next.js performance guidance](https://github.com/vercel/vercel-plugin/blob/main/skills/react-best-practices/SKILL.md) — prioritize waterfalls and bundles before micro-optimizations; verify recommendations against the project's installed Next.js version.
- [Vercel web design guidelines skill](https://github.com/vercel-labs/agent-skills/blob/main/skills/web-design-guidelines/SKILL.md) — focused code review using maintained accessibility and interaction rules.
- [Anthropic frontend design skill](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) — brief-specific visual judgment, plain-language actions and deliberate self-critique; keep this project's existing design tokens and constraints.
- [W3C ARIA Authoring Practices](https://github.com/w3c/aria-practices) — keyboard and semantics patterns for interactive widgets.
