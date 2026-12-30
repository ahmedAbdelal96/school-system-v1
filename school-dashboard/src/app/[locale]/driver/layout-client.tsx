"use client";

import DashboardLayout from "@/layout/DashboardLayout";
import { busDriverNavigation } from "@/config/navigation-items";

export default function DriverLayout({ children }: { children: React.ReactNode }) {
  return <DashboardLayout navigation={busDriverNavigation}>{children}</DashboardLayout>;
}
