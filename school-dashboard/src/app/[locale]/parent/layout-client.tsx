"use client";

import DashboardLayout from "@/layout/DashboardLayout";
import { parentNavigation } from "@/config/navigation-items";
import { ParentProvider } from "@/features/parent-dashboard/context/ParentContext";

export default function ParentLayout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardLayout navigation={parentNavigation} basePathPrefix="/parent">
      <ParentProvider>{children}</ParentProvider>
    </DashboardLayout>
  );
}
