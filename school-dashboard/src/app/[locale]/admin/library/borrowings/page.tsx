import { getTranslations } from "next-intl/server";
import { PageBreadCrumb } from "@/components/common/PageBreadCrumb";
import { BorrowingList } from "@/features/library/components/BorrowingList/BorrowingList";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "library" });
  return { title: t("admin.borrowingsTitle") };
}

export default async function AdminBorrowingsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "library" });

  return (
    <div className="space-y-6">
      <PageBreadCrumb
        pageTitle={t("admin.borrowingsTitle")}
        items={[
          { label: t("breadcrumb.dashboard"), href: `/${locale}/admin/dashboard` },
          { label: t("admin.library"), href: `/${locale}/admin/library/books` },
          { label: t("admin.borrowingsTitle") },
        ]}
      />
      <div className="rounded-2xl border border-border-light bg-surface-elevated p-6 shadow-theme-xs">
        <BorrowingList />
      </div>
    </div>
  );
}
