import { getTranslations } from "next-intl/server";
import { PageBreadCrumb } from "@/components/common/PageBreadCrumb";
import { BookList } from "@/features/library/components/BookList/BookList";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "library" });
  return { title: t("admin.booksTitle") };
}

export default async function AdminBooksPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "library" });

  return (
    <div className="space-y-6">
      <PageBreadCrumb
        pageTitle={t("admin.booksTitle")}
        items={[
          { label: t("breadcrumb.dashboard"), href: `/${locale}/admin/dashboard` },
          { label: t("admin.library"), href: `/${locale}/admin/library/books` },
          { label: t("admin.booksTitle") },
        ]}
      />
      <div className="rounded-2xl border border-border-light bg-surface-elevated p-6 shadow-theme-xs">
        <BookList basePath={`/${locale}/admin/library/books`} />
      </div>
    </div>
  );
}
