import { getTranslations } from "next-intl/server";
import { PageBreadCrumb } from "@/components/common/PageBreadCrumb";
import AdminNotificationsPanel from "@/features/notifications/components/AdminNotificationsPanel";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "notifications" });
  return { title: t("adminPage.title") };
}

export default async function AdminNotificationsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "notifications" });

  return (
    <div className="space-y-6">
      <PageBreadCrumb
        pageTitle={t("adminPage.title")}
        items={[
          { label: t("adminPage.dashboard"), href: `/${locale}/admin/dashboard` },
          { label: t("adminPage.title") },
        ]}
      />

      <AdminNotificationsPanel locale={locale} />
    </div>
  );
}
