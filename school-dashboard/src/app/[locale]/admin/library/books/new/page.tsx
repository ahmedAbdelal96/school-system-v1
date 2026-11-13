import { getTranslations } from "next-intl/server";
import { PageBreadCrumb } from "@/components/common/PageBreadCrumb";
import { BookForm } from "@/features/library/components/BookForm/BookForm";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "library" });
  return { title: t("form.createTitle") };
}

export default async function NewBookPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "library" });

  return (
    <div className="space-y-6">
      <PageBreadCrumb
        pageTitle={t("form.createTitle")}
        items={[
          { label: t("breadcrumb.dashboard"), href: `/${locale}/admin/dashboard` },
          { label: t("admin.booksTitle"), href: `/${locale}/admin/library/books` },
          { label: t("form.createTitle") },
        ]}
      />
      <div className="rounded-2xl border border-border-light bg-surface-elevated p-6 shadow-theme-xs">
        <BookForm redirectPath={`/${locale}/admin/library/books`} />
      </div>
    </div>
  );
}
