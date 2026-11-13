import { Noto_Kufi_Arabic, Inter } from "next/font/google";
import "./globals.css";
import "flatpickr/dist/flatpickr.css";
import { QueryProvider } from "@/providers/query-provider";
import { ToastProvider } from "@/providers/toast-provider";
import { ThemeHydration } from "@/components/providers/ThemeHydration";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { routing } from "@/i18n/routing";

// خط Cairo للعربي
const appArabic = Noto_Kufi_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-app-ar",
});

// خط Inter للإنجليزي
const appEnglish = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-app-en",
});

export const metadata: Metadata = {
  title: {
    default: "لوحة التحكم | Future Leaders Academy",
    template: "%s | FLA",
  },
  description: "نظام إدارة المدارس المتكامل - Future Leaders Academy",
  keywords: ["مدرسة", "تعليم", "طلاب", "إدارة", "FLA", "School System"],
};

type Props = {
  children: React.ReactNode;
};

export default async function RootLayout({ children }: Props) {
  // The root layout sits above the dynamic [locale] segment, so its params do
  // not contain the active locale. The middleware forwards the validated route
  // locale as a request header for document-level metadata.
  const requestHeaders = await headers();
  const requestedLocale = requestHeaders.get("x-school-locale");
  const locale = routing.locales.includes(requestedLocale as (typeof routing.locales)[number])
    ? requestedLocale!
    : routing.defaultLocale;
  const dir = locale === "ar" ? "rtl" : "ltr";

  return (
    <html lang={locale} dir={dir} suppressHydrationWarning>
      <body
        className={`${locale === "ar" ? appArabic.className : appEnglish.className} ${appArabic.variable} ${appEnglish.variable} min-h-screen bg-surface text-text-primary antialiased`}
      >
        <QueryProvider>
          <ThemeHydration />
          {children}
          <ToastProvider />
        </QueryProvider>
      </body>
    </html>
  );
}
