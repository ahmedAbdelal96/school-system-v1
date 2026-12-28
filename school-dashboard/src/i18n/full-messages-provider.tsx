import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";

// Keep portal translations under their own route boundary. Public auth pages
// do not need the entire catalog, and portal layouts remain mounted on navigation.
export async function FullMessagesProvider({ children }: { children: React.ReactNode }) {
  const messages = await getMessages();
  return <NextIntlClientProvider messages={messages}>{children}</NextIntlClientProvider>;
}
