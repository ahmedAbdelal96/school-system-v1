import { getTranslations } from "next-intl/server";
import { PageBreadCrumb } from "@/components/common/PageBreadCrumb";
import { StudentMaterialsView } from "@/features/subject-materials/components/StudentMaterialsView";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "subjectMaterials" });
  return { title: t("student.title") };
}

export default async function StudentSubjectMaterialsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "subjectMaterials" });

  return (
    <div className="space-y-6">
      <PageBreadCrumb
        pageTitle={t("student.title")}
        items={[
          { label: t("breadcrumb.dashboard"), href: `/${locale}/student/my-grades` },
          { label: t("student.title") },
        ]}
      />
      <StudentMaterialsView locale={locale} />
    </div>
  );
}
