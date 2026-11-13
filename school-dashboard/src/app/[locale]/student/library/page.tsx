import { getTranslations } from "next-intl/server";
import { PageBreadCrumb } from "@/components/common/PageBreadCrumb";
import { StudentLibraryView } from "@/features/library/components/StudentLibraryView";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "library" });
  return { title: t("student.title") };
}

export default async function StudentLibraryPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "library" });

  return (
    <div className="space-y-6">
      <PageBreadCrumb
        pageTitle={t("student.title")}
        items={[
          { label: t("breadcrumb.dashboard"), href: `/${locale}/student/my-grades` },
          { label: t("student.title") },
        ]}
      />
      <div className="rounded-2xl border border-border-light bg-surface-elevated p-6 shadow-theme-xs">
        <StudentLibraryView locale={locale} />
      </div>
    </div>
  );
}
