"use client";

import DashboardLayout from "@/layout/DashboardLayout";
import { adminNavigation } from "@/config/navigation-items";
import SubscriptionBanner from "@/features/platform-ops/components/SubscriptionBanner";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardLayout
      navigation={adminNavigation}
      basePathPrefix="/admin"
    >
      <SubscriptionBanner />
      {children}
    </DashboardLayout>
  );
}
