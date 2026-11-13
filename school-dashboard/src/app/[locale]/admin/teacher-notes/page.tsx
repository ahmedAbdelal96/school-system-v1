import { getTranslations } from "next-intl/server";
import { PageBreadCrumb } from "@/components/common/PageBreadCrumb";
import { AdminNoteList } from "@/features/teacher-notes/components/AdminNoteList/AdminNoteList";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "teacherNotes" });
  return { title: t("admin.title") };
}

export default async function AdminTeacherNotesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "teacherNotes" });

  return (
    <div className="space-y-6">
      <PageBreadCrumb
        pageTitle={t("admin.title")}
        items={[
          { label: t("breadcrumb.dashboard"), href: `/${locale}/admin/dashboard` },
          { label: t("admin.title") },
        ]}
      />
      <div className="rounded-2xl border border-border-light bg-surface-elevated p-6 shadow-theme-xs">
        <AdminNoteList />
      </div>
    </div>
  );
}
