"use client";

import { useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, ArrowRight, Bell, Inbox } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useAuthStore } from "@/stores/auth-store";
import { roleHomeActions } from "./role-home-actions";
import { SchoolDaySection } from "@/features/dashboard/components/SchoolDaySection";
import type { SchoolDaySectionKey } from "@/types/school-day";

/**
 * Today's computed numbers for the roles whose work has a section in
 * GET /dashboard/today. The backend still nulls anything the role may
 * not see, so this map only chooses what to ask for.
 */
const ROLE_TODAY_SECTIONS: Record<string, SchoolDaySectionKey[]> = {
  Accountant: ["finance"],
  Librarian: ["library"],
  Nurse: ["clinic"],
  Counselor: ["complaints", "attendance"],
  Receptionist: ["attendance", "admission"],
};

/**
 * Role home: the landing page for specialized staff and students.
 * One click from login to the role's most frequent task.
 */
export default function RoleHome({ fixedRole }: { fixedRole?: string }) {
  const t = useTranslations("navigation.roleHome");
  const user = useAuthStore((state) => state.user);
  // Persisted auth store hydrates on the client; render skeletons until then.
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  if (!hydrated) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label={t("loading")}>
        <div className="h-24 animate-pulse rounded-2xl border border-border-light bg-surface-secondary" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl border border-border-light bg-surface-secondary"
            />
          ))}
        </div>
      </div>
    );
  }

  const role = fixedRole ?? user?.roles?.[0];
  const actions = roleHomeActions(role);
  const firstName = user?.fullName?.trim().split(/\s+/)[0] ?? "";

  return (
    <div className="space-y-6">
      <header className="rounded-2xl border border-border-light bg-surface-elevated p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-bold text-text-primary sm:text-2xl">
            {firstName ? t("greeting", { name: firstName }) : t("quickActions")}
          </h1>
          {role && (
            <span className="rounded-full border border-domain-people-border bg-domain-people-soft px-3 py-1 text-xs font-semibold text-domain-people">
              {t(`roles.${role}`, { defaultValue: role })}
            </span>
          )}
        </div>
        <p className="mt-2 text-sm text-text-muted">{t("subtitle")}</p>
      </header>

      {role && ROLE_TODAY_SECTIONS[role] && (
        <SchoolDaySection variant="role" sections={ROLE_TODAY_SECTIONS[role]} />
      )}

      {actions.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-border-light bg-surface-secondary p-8 text-center">
          <Inbox className="mx-auto h-10 w-10 text-text-muted" aria-hidden />
          <h2 className="mt-3 text-base font-bold text-text-primary">{t("noRoleTitle")}</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-text-muted">{t("noRoleBody")}</p>
        </section>
      ) : (
        <section aria-label={t("quickActions")}>
          <h2 className="mb-3 text-base font-bold text-text-primary">{t("quickActions")}</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {actions.map((action) => (
              <Link
                key={action.key}
                href={action.path}
                className={`group flex min-h-11 items-center justify-between gap-3 rounded-2xl border p-5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus ${
                  action.primary
                    ? "border-domain-people-border bg-domain-people-soft sm:col-span-2 xl:col-span-1"
                    : "border-border-light bg-surface-elevated hover:bg-surface-secondary"
                }`}
              >
                <span className="flex items-center gap-3">
                  {action.key === "notifications" && (
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-domain-people-border bg-surface-elevated text-domain-people">
                      <Bell className="h-5 w-5" aria-hidden />
                    </span>
                  )}
                  <span className="text-sm font-semibold text-text-primary sm:text-base">
                    {t(`actions.${action.key}`)}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-domain-people">
                  {t("open")}
                  <ArrowLeft className="h-4 w-4 rtl:block ltr:hidden" aria-hidden />
                  <ArrowRight className="h-4 w-4 rtl:hidden ltr:block" aria-hidden />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
