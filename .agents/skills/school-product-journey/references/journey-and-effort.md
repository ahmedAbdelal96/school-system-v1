# School journey and effort design

## Observe before adding steps

- Identify the actor, task trigger, frequency, time pressure, device, starting context and desired outcome. Trace the actual UI, API, permissions and follow-on work; distinguish measured facts from assumptions. Include the recipient of a handoff, not only the initiator.
- Walk one representative task from entry to confirmed outcome. Count meaningful user actions, mandatory fields, repeated entries, navigation and waits. Establish the same starting state for before/after comparison. Count safety-critical review separately; the goal is less effort and fewer errors, not a click-count contest.
- For each step ask: can it be eliminated, inferred from trusted context, prefilled with an editable value, combined, or performed in bulk? Avoid asking for school, current year, IDs or a second confirmation when the system already knows the answer and no risk justifies it. Never infer a permission, child's identity, payment amount or irreversible consent.
- Prefer one clear primary action, in-context entry and preservation of entered data. Use progressive disclosure based on task complexity, not an arbitrary field count. Allow keyboard, mobile and assisted workflows; show understandable progress for long operations.
- Preview consequential bulk changes, detect conflicts, allow safe undo/draft/reversal where the domain supports it, and explain partial success by item. Avoid forced duplication, confirmation dialogs that add no protection, and workflows that appear complete while work is queued or failed.

## Prove improvement

For substantive workflow changes use the journey canvas, define representative users and data volumes, capture a baseline, then compare success, actions, repeat entry, task completion time and error/recovery. Use actual browser observation or a reproducible local test when available; label estimates and blocked observations. Design for both first-time guidance and efficient repeat use. Do not invent user research or a speed improvement.
