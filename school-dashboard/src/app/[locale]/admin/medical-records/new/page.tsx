import { getTranslations } from "next-intl/server";
import { PageBreadCrumb } from "@/components/common/PageBreadCrumb";
import { MedicalForm } from "@/features/medical-records/components/MedicalForm/MedicalForm";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "medicalRecords" });
  return { title: t("form.createTitle") };
}

export default async function NewMedicalRecordPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "medicalRecords" });

  return (
    <div className="space-y-6">
      <PageBreadCrumb
        pageTitle={t("form.createTitle")}
        items={[
          { label: t("breadcrumb.dashboard"), href: `/${locale}/admin/dashboard` },
          { label: t("admin.title"), href: `/${locale}/admin/medical-records` },
          { label: t("form.createTitle") },
        ]}
      />
      <div className="rounded-2xl border border-border-light bg-surface-elevated p-6 shadow-theme-xs">
        <MedicalForm redirectPath={`/${locale}/admin/medical-records`} />
      </div>
    </div>
  );
}
