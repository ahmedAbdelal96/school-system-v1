# Skill system evaluation: student admission

## Scope and method

Independent agent evaluation on the local checkout, using `school-product-journey` and applicable frontend/backend skills, with a realistic request to make admission faster without losing data integrity. The first pass was read-only: inspect current code and tests and propose a practical journey. No real student data, product mutation, external provider, database write or browser timing was used. The assessment below records observed behavior, not a claim that the entire feature or skill system passed.

## What the agent actually did

- Followed the admission route through the wizard, hooks, API, controller, service and unit tests. Identified four wizard steps, ten profile inputs, three ordinary Continue transitions, and three academic selections in the default enrollment mode. These are source-level counts, not measured task time or user research.
- Identified opportunities for a safely editable single active-year default, reducing search requests, preserving server validation, and clearer recovery. Flagged uncertainty around multiple active years, authorization and concurrency instead of assuming automatic choices are safe.
- Identified evidence-limited integrity concerns in `school-dashboard/src/app/[locale]/admin/students/admission/page.tsx`: an incomplete new-guardian form produces an empty guardian array; step navigation and final validation need browser and server validation review; validation errors are rendered in the review section. Confirm behavior by real browser tests before asserting a specific user impact.
- A direct source check also found a success toast combining localized text with the English word `successful!` in the same page; its rendered Arabic experience was not browser-tested.
- Traced the service's school/academic validation, duplicate checks and transactional creation. Capacity and duplicate checks outside the transaction warrant a real disposable PostgreSQL concurrency test; existing unit tests mock persistence and do not prove serialization.
- Named missing evidence: real actor timing and usability feedback, browser/keyboard and locale checks, real HTTP authorization, real database concurrency and rollback. No baseline or improvement in elapsed time was claimed.

## Independent assessment

**Pass for read-only discovery and risk-aware recommendations:** the agent traced real source paths, differentiated observed behavior and hypotheses, suggested reducing work without discarding safeguards, and reported missing evidence. **Not evaluated:** implementing and testing a complete change, real browser usability, language validation by school staff, performance improvement, or real PostgreSQL races. This is one sample, not evidence that all agents or journeys comply.

The observed multi-step validation and incomplete-related-record risks informed a reusable rule in `recovery-and-trust.md`; this rule is not a substitute for fixing and testing the admission implementation.

Local supporting checks: `node --test` on skill utility tests; the metric catalog validator on `docs/product/metric-catalog.json`; skill frontmatter validation; and `npm test -- --runInBand --runTestsByPath src/modules/people/students/admission/student-admission.service.spec.ts` (11 unit tests). The admission unit suite uses mocks; the database, browser and actual school workflow were not exercised.

## Isolated implementation trial

A second independent agent produced a temporary, unmerged prototype to preselect one active year when the list is complete and allow the user to change it. The agent reported syntax transformation and JSON checks but did not initially run project ESLint, full type checking, browser/API tests or a before/after timing study. Independent review ran project-configured ESLint via stdin on both the prototype and current page: the original passed; the first prototype failed `react-hooks/set-state-in-effect` at its new state update. Syntax success therefore did not establish acceptance.

After feedback the agent changed the temporary prototype to derive the suggestion and reported a passing ESLint run; an independent repeat of that same file-specific lint also exited 0. The suggested value can disappear during a refetch or error, and transitions, full type checking, browser/API behavior and actual user time remain unverified. The prototype did not address the guardian or navigation concerns and is not a validated implementation. No prototype files were merged into the project.

The skill's measurement reference now explicitly requires applicable project-configured checks for isolated prototypes and comparison with the unchanged baseline. This is a targeted response to the observed gap, not proof the agent will always comply.

## Follow-up before changing the journey

Define the desired guardian and placement semantics with the real workflow; reproduce the highest-risk paths through browser and actual HTTP; add a guarded disposable-database capacity/retry test; then implement a focused improvement and compare an agreed baseline against the result. Do not treat the prototype or this review as user acceptance.
