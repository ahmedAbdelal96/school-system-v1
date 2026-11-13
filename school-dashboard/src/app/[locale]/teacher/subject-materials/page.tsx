import { getTranslations } from "next-intl/server";
import { PageBreadCrumb } from "@/components/common/PageBreadCrumb";
import { TeacherMaterialList } from "@/features/subject-materials/components/TeacherMaterialList";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "subjectMaterials" });
  return { title: t("teacher.title") };
}

export default async function TeacherSubjectMaterialsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "subjectMaterials" });

  return (
    <div className="space-y-6">
      <PageBreadCrumb
        pageTitle={t("teacher.title")}
        items={[
          { label: t("breadcrumb.dashboard"), href: "/teacher/dashboard" },
          { label: t("teacher.title") },
        ]}
      />
      <TeacherMaterialList />
    </div>
  );
}
