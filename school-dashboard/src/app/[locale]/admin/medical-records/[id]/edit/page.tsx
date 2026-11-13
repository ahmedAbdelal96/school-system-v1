import { getTranslations } from "next-intl/server";
import { PageBreadCrumb } from "@/components/common/PageBreadCrumb";
import { MedicalEditClient } from "@/features/medical-records/components/MedicalForm/MedicalEditClient";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "medicalRecords" });
  return { title: t("form.editTitle") };
}

export default async function EditMedicalRecordPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  const t = await getTranslations({ locale, namespace: "medicalRecords" });

  return (
    <div className="space-y-6">
      <PageBreadCrumb
        pageTitle={t("form.editTitle")}
        items={[
          { label: t("breadcrumb.dashboard"), href: `/${locale}/admin/dashboard` },
          { label: t("admin.title"), href: `/${locale}/admin/medical-records` },
          { label: t("form.editTitle") },
        ]}
      />
      <div className="rounded-2xl border border-border-light bg-surface-elevated p-6 shadow-theme-xs">
        <MedicalEditClient
          id={id}
          redirectPath={`/${locale}/admin/medical-records`}
        />
      </div>
    </div>
  );
}
