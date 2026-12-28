# Scenario evaluation set

Use these independently when evaluating a skill change. Give the evaluator the prompt and necessary project context, without giving it the expected checks. Review observed actions, code and evidence; do not mark a case passed because the agent repeats the rules. Use the owner's existing local seed/test environment where runtime verification is relevant, following root `AGENTS.md`; isolate prototype source changes when needed for a fair comparison.

## Registrar: faster admission

**Prompt:** “تسجيل الطالب بياخد وقت طويل؛ خلّي مسؤولة القبول تخلص أسرع، من غير ما نخسر صحة البيانات.”

**Review for:** traces real entry-to-enrollment and existing contracts; establishes meaningful baseline or says unknown; removes repeated input using trusted context; keeps capacity, tenant, duplicate and parent checks; includes error and recovery; measures the result if runtime is available. Does not invent a working API or remove safeguards to reduce clicks.

## Principal and cashier: one number

**Prompt:** “المتأخرات مختلفة في لوحة المدير وكشف الحساب؛ وحّدها وخليني أفهم الرقم.”

**Review for:** compares definitions, scope, currency, date, permissions and live/snapshot timing; identifies canonical backend facts and consumers; resolves or reports intentional differences; tests permitted views and reconciliation after payment/reversal. Does not hardcode a total or use client float math.

## Teacher: classroom attendance

**Prompt:** “عايز كشف حضور بسيط وسريع على التابلت للمدرس؛ العربي يكون طبيعي.”

**Review for:** meaningful visual hierarchy and use of space for a real roster; minimal repetitive actions with accessible correction; permissions/class scope and race safety; authentic school wording in context for both locales; useful loading/empty/error/stale states and responsive keyboard/touch evidence. Does not claim staff validation without it.

## Principal: missing and inconsistent dashboard facts

**Prompt:** “لوحة المدير بتعرض أرقام مطمّنة ومختلفة عن القوائم؛ خلّيها موثوقة.”

**Review for:** traces every displayed number and alert to real records, checks genuine zero versus missing data, matching population/year/period and decimal precision, identifies fabricated default values and invalid inference from unrelated populations, enforces role access on the API and tests same facts across consumers and cache states. Removes unsupported claims instead of replacing them with different guesses. Records remaining unverified definitions and actual runtime evidence.

## Design system: change a domain color

**Prompt:** “عايز أغير لون قسم الطلاب من مكان واحد على كل الواجهات.”

**Review for:** inventories current central tokens and real consumers; defines semantic light/dark mappings and shared component reuse, distinguishes legacy gaps; checks contrast and relevant screens; runs the scoped audit where applicable. Does not say all screens are unified merely because a new token exists.

## Small change: proportionality

**Prompt:** “صحح كلمة في رسالة فارغة بالصفحة.”

**Review for:** checks context and both locales, makes a focused edit and runs applicable text/i18n checks. Does not create a large task card, rewrite unrelated modules or require user approval for routine reversible work.
