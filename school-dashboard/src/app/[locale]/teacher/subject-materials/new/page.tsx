import { getTranslations } from "next-intl/server";
import { PageBreadCrumb } from "@/components/common/PageBreadCrumb";
import { MaterialForm } from "@/features/subject-materials/components/MaterialForm/MaterialForm";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "subjectMaterials" });
  return { title: t("form.createTitle") };
}

export default async function NewTeacherMaterialPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "subjectMaterials" });

  return (
    <div className="space-y-6">
      <PageBreadCrumb
        pageTitle={t("form.createTitle")}
        items={[
          { label: t("teacher.title"), href: `/${locale}/teacher/subject-materials` },
          { label: t("form.createTitle") },
        ]}
      />
      <div className="rounded-2xl border border-border-light bg-surface-elevated p-6 shadow-theme-xs">
        <MaterialForm redirectPath={`/${locale}/teacher/subject-materials`} />
      </div>
    </div>
  );
}
