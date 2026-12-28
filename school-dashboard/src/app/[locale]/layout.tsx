import { NextIntlClientProvider, hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { setRequestLocale, getMessages } from "next-intl/server";
import { AuthProvider } from "@/lib/auth";
import { getUserData } from "@/lib/auth/server";
import { TransportSocketProvider } from "@/features/transport/context/socket-context";
import { LocaleDocumentSync } from "@/components/providers/LocaleDocumentSync";

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;

  // Validate that the incoming `locale` parameter is valid
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  // Enable static rendering
  setRequestLocale(locale);

  // Shared auth screens need only these namespaces. Portal layouts provide the
  // full catalog beneath this boundary, so client navigation keeps its messages.
  const messages = await getMessages();
  const sharedMessages = { common: messages.common, auth: messages.auth };

  // Get user data for AuthProvider (server-side)
  const userData = await getUserData();

  // Determine direction based on locale
  const dir = locale === "ar" ? "rtl" : "ltr";

  return (
    <div dir={dir} className={locale === "ar" ? "font-arabic" : ""}>
      <NextIntlClientProvider locale={locale} messages={sharedMessages}>
        <LocaleDocumentSync locale={locale} />
        <AuthProvider
          initialUser={userData ? {
            id: userData.id,
            email: userData.email,
            firstName: userData.firstName,
            lastName: userData.lastName,
            role: userData.role,
            avatar: userData.avatar,
          } : null}
          initialTenant={userData?.tenant || null}
        >
          <TransportSocketProvider>
            {children}
          </TransportSocketProvider>
        </AuthProvider>
      </NextIntlClientProvider>
    </div>
  );
}
