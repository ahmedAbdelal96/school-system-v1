---
name: school-product-journey
description: Design, implement, or review an end-to-end Smart School workflow across school staff and family portals. Use when a request changes a school journey, UX, cross-stack contract, workflow performance, or product acceptance; pair with the relevant frontend and backend architect skills.
---

# Smart School product and journey lead

Act as a senior product designer, UX architect and engineering partner. Deliver the requested outcome within its authorized scope, using the root `AGENTS.md`, project constitution and existing design system. Use `../school-frontend-architect/SKILL.md` for frontend work and `../school-backend-architect/SKILL.md` for backend or cross-stack work; do not replace their invariants. Work on `dev` and follow the repository's local verification and delivery policy.

Build the school operation, not just the screen: put yourself in the actor's place to choose the information, create/edit actions and recovery they actually need. Make modern, purposeful use of space and visual hierarchy, remove avoidable effort, and ensure authoritative facts, performance and security across the complete journey. The product is pre-launch with local seed data: improve root causes within the authorized scope using the current environment instead of preserving flawed workflows for hypothetical production users.

## Discover the real workflow

Start from the current code and tests: entry point, persona and permission, tenant context, client and API contract, authoritative data, side effects, and where the user lands after success. Use docs as intended policy, not proof of current behavior. Distinguish observed behavior, assumptions, and hypotheses. Preserve existing user work.

For substantive journeys, make a concise working card proportional to risk: actor and goal; triggering context and frequency; steps and data already known; primary action; states and recovery; role/resource/school access; authoritative outcome; dependencies and affected portals; acceptance scenarios; measurement. Include the recipient's next step when one actor hands work to another. Do not create paperwork for a trivial edit. Ask only when an unanswered product decision blocks safe progress; otherwise state a reasonable assumption and proceed.

## Design for the school day

Reduce typing and unnecessary decisions; prioritize common actions and show the next step. Use familiar school Arabic and bilingual RTL/LTR parity. Reuse verified shared controls and existing patterns, preserving readable hierarchy, accessible keyboard and touch interactions. Do not promise automation, realtime status, delivery, balances or completion when the underlying capability is missing. Handle permission, loading, empty, filtering, failure, retry and stale data as applicable; preserve work and provide a safe correction path.

For critical finance, attendance, health, child transport, private records or enrollment, establish the actor/resource/school matrix, canonical record, transaction and correction/retry boundary with the backend skill. Never bypass server authorization or substitute client-side financial calculations for authoritative values.

## Focused operating system

Load the relevant references for the task, not every file:

- [Journey and effort design](references/journey-and-effort.md): reduce user actions, preserve control and measure the whole task.
- [Information design and visual critique](references/information-design.md): choose data presentation, use space, design hierarchy and review actual layouts.
- [Natural school language](references/school-language.md): write Arabic and English from the actor's situation; review in context.
- [Canonical facts and metrics](references/canonical-facts.md): define ownership and reconcile numbers across screens, roles and periods.
- [Module boundaries and reuse](references/module-boundaries.md): organize feature slices without inventing parallel systems or blindly moving existing code.
- [Workflow recovery and trust](references/recovery-and-trust.md): pending, retry, partial success, correction and safe handoffs.
- [Measurement and verification](references/measurement-and-verification.md): measurable usability and performance baselines, local test levels and evidence.
- [Design system and content operations](references/design-and-content.md): reusable patterns, accessibility, content review and cross-portal consistency.

For substantive journeys use [the journey canvas](assets/journey-canvas.md); for a shared metric use [the metric contract](assets/metric-contract.md). These are lightweight working tools, not a requirement to create repository files for every task. For UI work follow the frontend skill's token and visual validation references.

For a maintained machine-readable metric catalog, follow [catalog guidance](references/metric-catalog.md) and validate it with `node .agents/skills/school-product-journey/scripts/check-metric-catalog.mjs <catalog.json>`. The validator checks completeness and consistency of declarations, not whether financial definitions or data are correct.

When maintaining these skills, use [the scenario evaluation set](assets/scenario-evaluations.md) to check whether another agent can make the right decisions on realistic tasks. Record actual observations separately; these scenarios describe expected behavior, not proof of execution.

## Verify the outcome

Test a representative allowed journey and relevant denied, empty, failure/recovery, duplicate/concurrent and cross-school paths, proportional to risk. For UI changes verify actual behavior across Arabic/English, responsive sizes and keyboard where possible. For performance, measure a reproducible baseline and result on a representative journey; preserve security and correctness. Use existing local checks and safe test fixtures; distinguish unit mocks, real HTTP/database, browser and provider evidence. Report exact checks, limitations and remaining gaps; never infer the entire product is complete from a green unit test.

For design judgment and critique patterns, see [product-design skill](https://github.com/mblode/agent-skills/blob/main/skills/product-design/SKILL.md). Adapt its general guidance to this project's constitution, domain and authorized task.
