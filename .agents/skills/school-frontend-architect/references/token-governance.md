# Global design tokens and scoped audits

The source of theme values is the shared theme/token layer, currently `school-dashboard/src/app/globals.css`; inspect its current declarations and any other central theme owner before changing it. New or changed UI consumes shared semantic tokens and reusable components. A domain color badge retains its approved domain meaning, but should obtain color through centrally defined semantic domain tokens; if they do not exist, add appropriately named light/dark tokens and mappings in the shared layer as part of the authorized UI change, preserving contrast and existing consumers. Do not introduce per-component color values, raw Tailwind palette shades or ad hoc chart palettes. Data-driven user-provided colors or third-party assets need an explicit, documented boundary rather than silent exemptions.

Map purpose to token (surface, text, border, focus, status, domain or chart series), verify dark/light and contrast, and ensure a change in the central definition reaches the affected views. Never consolidate colors solely because their current hex values match: they may have different meanings. Do not mass-rewrite unrelated legacy components. Reuse or improve shared primitives rather than cloning a screen-specific button, modal, table or card.

Run the scoped heuristic against the changed frontend source files:

```bash
node .agents/skills/school-frontend-architect/scripts/audit-colors.mjs --check path/to/changed-file.tsx
```

It reports literal hex/color functions, arbitrary Tailwind colors and direct palette utilities. It is a triage tool, not an AST parser, contrast test or proof of token usage: inspect each hit in context (comments, fixtures and legitimate data may be false positives); it cannot detect all indirect or dynamically constructed colors. Do not run it against the central token definition itself as if values there were violations. Report exclusions and remaining legacy findings; never silence a real violation solely to pass a scanner.
