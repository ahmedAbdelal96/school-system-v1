# Domain icon badges and visual consistency

Use the existing shared UI and design system to make school domains recognizable without adding decoration that competes with the task. When an icon badge is called for, use a contained, softly tinted surface, border and foreground with accessible contrast. Keep sizing and spacing consistent with the shared component and content density; use Lucide icons when appropriate.

| Domain | Canonical color family | Example icons |
|---|---|---|
| Academics and examinations | Indigo | GraduationCap, BookOpen, Award |
| Students and staff | Sky | Users, UserCheck, UserPlus |
| Finance and cashier | Emerald | Receipt, Wallet, CreditCard |
| Transport and operations | Amber | Bus, MapPin, Utensils |
| Alerts and engagement | Rose | Bell, Megaphone, HeartPulse |

Colors must come from centrally owned semantic domain tokens, including dark mode, not raw palette utilities in each component. If the needed token or reusable badge is missing, add the smallest shared, accessible design-system primitive within the authorized task. Check existing usages, contrast, semantics and light/dark rendering. See [token governance](token-governance.md) for the scoped audit and limitations.
