import { getTranslations } from "next-intl/server";
import { PageBreadCrumb } from "@/components/common/PageBreadCrumb";
import { MedicalList } from "@/features/medical-records/components/MedicalList/MedicalList";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "medicalRecords" });
  return { title: t("admin.title") };
}

export default async function AdminMedicalRecordsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "medicalRecords" });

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
        <MedicalList basePath={`/${locale}/admin/medical-records`} />
      </div>
    </div>
  );
}
