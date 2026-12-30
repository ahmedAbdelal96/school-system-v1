import { FullMessagesProvider } from "@/i18n/full-messages-provider";
import PortalLayout from "./layout-client";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <FullMessagesProvider>
      <PortalLayout>{children}</PortalLayout>
    </FullMessagesProvider>
  );
}
