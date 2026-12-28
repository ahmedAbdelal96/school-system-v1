import { FullMessagesProvider } from "@/i18n/full-messages-provider";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <FullMessagesProvider>{children}</FullMessagesProvider>;
}
