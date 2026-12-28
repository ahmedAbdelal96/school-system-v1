"use client";

import DashboardLayout from "@/layout/DashboardLayout";
import { teacherNavigation } from "@/config/navigation-items";

export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardLayout navigation={teacherNavigation} basePathPrefix="/teacher">
      {children}
    </DashboardLayout>
  );
}
