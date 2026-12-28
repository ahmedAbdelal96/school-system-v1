# Smart School System — Component Architecture & Engineering Patterns

**Authority Reference:** `docs/constitution/SMART_SCHOOL_CONSTITUTION.md` (Article 3) & `school-dashboard/AGENTS.md`  
**Target:** `school-dashboard/src/` (Next.js 16 App Router, React 19, Tailwind CSS v4, Radix UI, TanStack Query v5)

---

## 1. Directory Structure & Feature Encapsulation

The frontend enforces a strict **Domain-Driven Feature Package Architecture**:

```text
school-dashboard/src/
├── app/[locale]/               # Next.js 16 App Router localized routing tree
│   ├── (admin)/                # Admin portal route group
│   ├── admin/                  # School ERP management views
│   ├── teacher/                # Classroom teacher cockpit
│   ├── parent/                 # Multi-child parent portal
│   ├── student/                # Student self-service
│   ├── driver/                 # Bus transport & boarding scanner
│   ├── staff/                  # Staff self-service
│   └── super-admin/            # Platform multi-tenant administration hub
│
├── features/[feature-name]/    # Encapsulated feature package
│   ├── api/                    # Typed Axios HTTP client methods ([feature]-api.ts)
│   ├── hooks/                  # TanStack React Query custom hooks (use-[feature].ts)
│   ├── types/                  # TypeScript interfaces, DTOs & view models
│   └── components/             # Smart feature components, modals, forms & lists
│
├── components/                 # Global shared UI & Design System
│   ├── ui/                     # Radix UI primitives, buttons, inputs, dialogs, badges
│   ├── dashboard/              # 7 Canonical Dashboard Widgets
│   ├── layout/                 # AppShell, Sidebar, Header, Breadcrumbs
│   └── common/                 # Language switcher, theme toggle, avatar
│
├── context/ & stores/          # Zustand stores for global client state (session, active school)
├── lib/                        # Axios instance, formatting utilities, queryClient
└── i18n/                       # next-intl configuration & message loaders
```

---

## 2. Inviolable Architectural Rules

### Rule 1: Thin App Router Page Coordinators
App Router page files (`app/[locale]/.../page.tsx`) must never contain complex business logic, direct API queries, or monolithic JSX. They must act solely as thin coordinators:

```tsx
// ✅ Correct: Thin Page Coordinator
import { StudentRosterView } from "@/features/students/components/StudentRosterView";

export default async function StudentsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return <StudentRosterView locale={locale} />;
}
```

### Rule 2: TanStack Query v5 Hook Conventions
Always use query key factories for predictable cache invalidation:

Administrative portals must validate the current session against the backend before rendering. Browser cookies and decoded JWT payloads are navigation hints, never proof of authorization. Clear user-specific query and legacy authentication state on account changes; a mismatched displayed identity and verified session must fail closed. Test school and platform accounts, forged credentials, backend unavailability and switching accounts.

```typescript
// features/students/hooks/use-students.ts
import { browserErrorMessage } from "@/lib/errors/messages";

export const studentKeys = {
  all: ['students'] as const,
  lists: () => [...studentKeys.all, 'list'] as const,
  list: (filters: StudentFilterParams) => [...studentKeys.lists(), filters] as const,
  details: () => [...studentKeys.all, 'detail'] as const,
  detail: (id: string) => [...studentKeys.details(), id] as const,
};

export function useStudents(filters: StudentFilterParams) {
  return useQuery({
    queryKey: studentKeys.list(filters),
    queryFn: () => getStudentsApi(filters),
    staleTime: 1000 * 60 * 2, // 2 minutes
  });
}

export function useCreateStudent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createStudentApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: studentKeys.lists() });
      toast.success("تم تسجيل بيانات الطالب بنجاح");
    },
    onError: (err) => {
      toast.error(browserErrorMessage(err, { mutation: true }));
    },
  });
}
```

For user-facing API failures use `classifyError` and `errorMessage` or `browserErrorMessage` from `src/lib/errors/`, with the active locale. Never render raw server messages, stack traces, Axios messages, or internal error codes. Preserve the original error for field-contract mapping and diagnostics. Distinguish network, timeout, authentication, permissions, conflict and service failures; preserve form input and give a safe next step. For financial and other non-idempotent submissions, a timeout does not prove failure: check the authoritative result before offering another submission. Existing screens that bypass this interface must be migrated and verified per workflow, not assumed covered.

### Rule 3: Form Validation with `react-hook-form` & `zod`
- Never handle form state with unvalidated standard `useState`.
- Define schemas matching backend DTO constraints:

```typescript
// features/students/types/student-schema.ts
import { z } from "zod";

export const createStudentSchema = z.object({
  fullNameAr: z.string().min(3, "الاسم بالعربية مطلوب ويجب ألا يقل عن 3 أحرف"),
  fullNameEn: z.string().min(3, "English name is required"),
  nationalId: z.string().regex(/^[0-9]{10,14}$/, "رقم الهوية / الإقامة غير صحيح"),
  gender: z.enum(["MALE", "FEMALE"]),
  birthDate: z.string().min(1, "تاريخ الميلاد مطلوب"),
  gradeLevelId: z.string().uuid("يرجى اختيار المرحلة الدراسية"),
  classId: z.string().uuid("يرجى اختيار الفصل الدراسي"),
});
export type CreateStudentInput = z.infer<typeof createStudentSchema>;
```

### Rule 4: UI Primitives First
Check `@/components/ui/` before authoring any custom element:
- Modal Dialog: `@/components/ui/dialog`
- Alert Dialog: `@/components/ui/alert-dialog`
- Form controls: `@/components/ui/form`, `@/components/ui/input`, `@/components/ui/textarea`
- Dropdowns: `@/components/ui/searchable-combobox`, `@/components/ui/native-select`
- Dates & Times: `@/components/ui/date-picker`, `@/components/ui/time-picker`
- Multi-step wizards: `@/components/ui/wizard`
- Feedback: `sonner` (`toast.success()`, `toast.error()`)
