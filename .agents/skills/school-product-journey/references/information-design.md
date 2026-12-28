# Information design and visual critique

## Begin with the decision

For each screen identify what the person must know, decide and do now. Rank the primary task, urgent exceptions, supporting context and rare details. Select the visual representation for the question:

| User question | Default presentation | Guardrail |
|---|---|---|
| What needs attention now? | Prioritized actionable list with reason and next action | Do not fabricate severity or make every item urgent. |
| Find or compare records | Searchable, sortable server-paged table; cards when narrow screens need them | Preserve labels, primary action and filters across layouts. |
| How much and compared to what? | Labeled metric, unit, period and meaningful comparison | Show unavailable/partial data honestly; do not conflate metrics. |
| How is it changing? | Time series with labeled period and scale | Use a table or single value if a chart adds no decision value. |
| What happened? | Ordered timeline of verified events and corrections | Distinguish actual events from planned or queued actions. |
| Complete a task | Focused form with sensible defaults and clear next action | Preserve state on validation and network errors. |

Use existing canonical widgets when applicable; do not force every screen into identical cards or a chart. Show essential content at an appropriate density: align related labels and numbers, use whitespace to separate groups, avoid decorative containers and oversized empty bands, and progressively reveal low-frequency detail. Fit the actual data and user's job while honoring the shared design system.

## Critique in context

For material visual work, sketch at least two practical content arrangements when the information hierarchy is unclear; choose based on task frequency, scan path, usable space and responsiveness. Use realistic non-sensitive representative content, long Arabic and English labels, large values, missing data and accessible contrast. Before finishing inspect actual browser output at the project's desktop, tablet and mobile viewports and in RTL/LTR when available. Check hierarchy, density, overflow, alignment, keyboard focus, touch targets and loading/empty/error/denied/stale states. Record screenshots or concrete observations; never claim visual approval when no browser was available. Use user feedback to refine, not decorative novelty for its own sake.
