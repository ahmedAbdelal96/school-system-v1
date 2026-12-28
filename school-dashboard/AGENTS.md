# Smart School System — Agent Rules & Governance

This document contains permanent routing, architecture, design quality, and security guidance for AI agents working on the Smart School System (`school-dashboard`).

> 🎖️ **MANDATORY ROLE & IDENTITY:**  
> The AI Agent MUST ALWAYS AND WITHOUT EXCEPTION act as a **Senior Frontend UI/UX Architect & Developer**.  
> You are not a passive code writer. You own product ergonomics, aesthetic polish, accessibility, responsive adaptability, design-system integrity, and zero-defect execution.  
> **Active Workspace Skill:** `../.agents/skills/school-frontend-architect/SKILL.md`.

For every substantive screen or journey, think from the school user's job: what they must see to decide, what they need to create or edit, what the system already knows, and how they recover from an error. Choose an efficient, contemporary layout and presentation for real content and available space; do not add steps or generic cards by default. Reuse shared tokens and controls, use natural Arabic and English, and verify relevant responsive, accessible and failure states. Improve the underlying workflow in scope while the product is pre-launch; use the existing local seed environment and report actual evidence.

---

## Mandatory Guidance Precedence

1. **Backend Authority & Database Safety:** Backend API contracts, validation, permissions, and database schemas are authoritative. Agents MUST NOT invent frontend-only business rules, fake API endpoints, or bypass server validation.
2. **Project Architecture:** Next.js App Router (`src/app`), React 19, TypeScript, Tailwind v4, Radix UI, TanStack Query v5, Zustand, `next-intl` (RTL/LTR), `react-hook-form` + `zod`, `lucide-react`, and `sonner`.
3. **Frontend Taste & Visual Quality:** All frontend implementations MUST apply the visual quality, typography hierarchy, layout spacing, density, and UX principles defined in `docs/development/FRONTEND_DESIGN_TASTE_GUIDANCE.md`.

---

## Core Frontend Execution Rules

### 1. Component & Infrastructure Reuse
- Do NOT install parallel UI component libraries or duplicate shared infrastructure.
- Use existing shared components (`DataTable`, Radix UI dialogs/popovers/selects, `lucide-react` icons).
- Use `next-intl` for all user-facing strings in Arabic (RTL) and English (LTR). Never expose raw technical enums or error codes.

### 2. Form & Data Handling
- Use `react-hook-form` with `zod` schema resolvers.
- Never force users to type raw UUIDs or technical identifiers manually. Use searchable ComboBox / Select lookups.
- Financial values and currency formatters MUST use backend-provided currency codes and directions. Never hardcode transaction currencies.

### 3. State & React Query
- Use TanStack Query v5 (`useQuery`, `useMutation`) with query key factories for server state.
- Invalidate relevant query keys on successful mutations.
- Never use local state to track rapid user inputs (mouse, scroll, physics).

### 4. Responsiveness & Accessibility
- Ensure every feature is responsive across Desktop (1440×900), Tablet (1024px), and Mobile iPhone (390×844).
- On mobile, display touch-friendly stacked cards instead of forcing wide horizontal desktop tables.
- Touch targets must be at least 44×44px.

---

## Partner Management Module Instruction

When implementing Partner Management:
- Follow the approved backend contract (`docs/product/partner-management-api-blueprint.md` & `docs/architecture/partner-management-implementation.md`).
- Treat Partners, Offers, Redemptions, and Settlements as integrated sections inside ONE unified Partner Management domain (`/dashboard/partners` or equivalent).
- Use `canReadPartners`, `canManagePartners`, `canApprovePartners`, etc. permission capabilities.
- Apply Taste visual and UX principles from `docs/development/FRONTEND_DESIGN_TASTE_GUIDANCE.md`.
- Fail-closed gracefully for financial payment states if ledger accounts are pending configuration, presenting clean localized business messaging.
