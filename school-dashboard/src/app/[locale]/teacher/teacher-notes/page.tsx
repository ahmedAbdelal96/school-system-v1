import { getTranslations } from "next-intl/server";
import { PageBreadCrumb } from "@/components/common/PageBreadCrumb";
import { TeacherNoteBoard } from "@/features/teacher-notes/components/TeacherNoteBoard";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "teacherNotes" });
  return { title: t("teacher.title") };
}

export default async function TeacherNotesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "teacherNotes" });

  return (
    <div className="space-y-6">
      <PageBreadCrumb
        pageTitle={t("teacher.title")}
        items={[
          { label: t("breadcrumb.dashboard"), href: "/teacher/dashboard" },
          { label: t("teacher.title") },
        ]}
      />
      <div className="rounded-2xl border border-border-light bg-surface-elevated p-6 shadow-theme-xs">
        <TeacherNoteBoard locale={locale} />
      </div>
    </div>
  );
}
