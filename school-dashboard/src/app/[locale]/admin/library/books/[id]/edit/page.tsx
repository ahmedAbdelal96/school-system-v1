import { getTranslations } from "next-intl/server";
import { PageBreadCrumb } from "@/components/common/PageBreadCrumb";
import { BookEditClient } from "@/features/library/components/BookForm/BookEditClient";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "library" });
  return { title: t("form.editTitle") };
}

export default async function EditBookPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  const t = await getTranslations({ locale, namespace: "library" });

  return (
    <div className="space-y-6">
      <PageBreadCrumb
        pageTitle={t("form.editTitle")}
        items={[
          { label: t("breadcrumb.dashboard"), href: `/${locale}/admin/dashboard` },
          { label: t("admin.booksTitle"), href: `/${locale}/admin/library/books` },
          { label: t("form.editTitle") },
        ]}
      />
      <div className="rounded-2xl border border-border-light bg-surface-elevated p-6 shadow-theme-xs">
        <BookEditClient id={id} redirectPath={`/${locale}/admin/library/books`} />
      </div>
    </div>
  );
}
