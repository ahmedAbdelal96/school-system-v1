import { getTranslations } from "next-intl/server";
import { PageBreadCrumb } from "@/components/common/PageBreadCrumb";
import { MaterialList } from "@/features/subject-materials/components/MaterialList/MaterialList";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "subjectMaterials" });
  return { title: t("list.title") };
}

export default async function AdminSubjectMaterialsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "subjectMaterials" });

  return (
    <div className="space-y-6">
      <PageBreadCrumb
        pageTitle={t("list.title")}
        items={[
          { label: t("breadcrumb.dashboard"), href: `/${locale}/admin/dashboard` },
          { label: t("breadcrumb.academics") },
          { label: t("list.title") },
        ]}
      />
      <MaterialList />
    </div>
  );
}
