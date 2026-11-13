import { getTranslations } from "next-intl/server";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { MaterialEditClient } from "@/features/subject-materials/components/MaterialForm/MaterialEditClient";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "subjectMaterials" });
  return { title: t("form.editTitle") };
}

export default async function EditSubjectMaterialPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  const t = await getTranslations({ locale, namespace: "subjectMaterials" });

  return (
    <div className="space-y-6">
      <PageBreadcrumb
        pageTitle={t("form.editTitle")}
      />
      <div className="rounded-2xl border border-border-light bg-surface-elevated p-6 shadow-theme-xs">
        <MaterialEditClient id={id} />
      </div>
    </div>
  );
}
