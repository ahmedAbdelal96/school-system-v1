import type { Metadata } from "next";
import DashboardPage from "@/features/dashboard/components/DashboardPage";
import { setRequestLocale, getTranslations } from "next-intl/server";

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "dashboard" });

  return {
    title: t("schoolOverview"),
    description: "School Management System Dashboard",
  };
}

export default async function Dashboard({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  return <DashboardPage />;
}
