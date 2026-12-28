# Natural school language: Arabic and English

Words must describe the actual action and outcome for the actor, not the internal implementation. Start with the school situation and real content, consult `../../school-frontend-architect/references/school-domain-vocabulary.md`, then write each language naturally rather than translating word by word. School terminology differs by country and institution; avoid treating one regional variant as universal. If the jurisdiction or policy affects the meaning, follow confirmed project requirements or explicitly identify the assumption.

## Review each changed string in context

1. Identify the reader, school task, entity, status and next action. Read the label together with its value, button, result and error. Use the same term for the same fact throughout the journey.
2. Prefer concrete verbs and objects: a button says what will happen; its success message says what actually happened. An error explains the problem and the next safe action, without raw API or database terms. Avoid verbose or theatrical copy.
3. Check ambiguous concepts against real policy: a receipt, invoice, refund, balance, enrolled student and active student are not interchangeable. Do not rename concepts in a way that changes their meaning. Use singular/plural and gender-sensitive forms where the locale supports them, and isolate mixed-direction identifiers.
4. Review Arabic and English independently for naturalness, clarity and meaning parity, including empty, denied, partial, delayed and failure states. Check actual rendered screens at realistic lengths; encoding and key-parity checks cannot judge authentic language.
5. A dictionary is guidance, not proof of native field usage. Flag uncertain region-specific wording for school-staff review where possible; do not claim such review happened unless it did.

Illustrative checks: a registrar completing an admission should see an action describing registration, not a generic translation of “submit”; a cashier should see the legally accurate name of the document and an amount in the school's actual currency; a teacher should see the class and academic context of the attendance being recorded.

For changed Arabic locale files or components, optionally run `node .agents/skills/school-product-journey/scripts/audit-language.mjs <file> [file ...]` to flag a small set of suspect phrases for contextual review. It is a warning tool: it neither proves natural wording nor reliably detects region-specific terminology; comments, documentation and legitimate quotations can be false positives. Do not replace every hit mechanically or alter unrelated existing copy.
