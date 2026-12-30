"use client";

import { useSidebar } from "@/stores";
import AppHeader from "@/layout/AppHeader";
import DynamicSidebar from "@/layout/DynamicSidebar";
import Backdrop from "@/layout/Backdrop";
import React from "react";
import { useLocale } from "next-intl";
import { NavigationConfig } from "@/config/navigation-items";

interface DashboardLayoutProps {
  children: React.ReactNode;
  navigation: NavigationConfig;
  basePathPrefix?: string; // e.g., "/super-admin" or ""
}

/**
 * Shared Dashboard Layout
 * Layout مشترك يستخدمه كل من Admin و Super Admin
 * 
 * @param navigation - محتوى القوائم الجانبية
 * @param basePathPrefix - البادئة للمسارات (مثلاً "/super-admin")
 */
export default function DashboardLayout({
  children,
  navigation,
  basePathPrefix = "",
}: DashboardLayoutProps) {
  const { isExpanded, isHovered, isMobileOpen } = useSidebar();
  const locale = useLocale();
  const isRTL = locale === "ar";

  // Dynamic class for main content margin based on sidebar state
  // RTL: use margin-right (mr), LTR: use margin-left (ml)
  const mainContentMargin = isMobileOpen
    ? "mx-0"
    : isExpanded || isHovered
    ? isRTL
      ? "lg:mr-[290px]"
      : "lg:ml-[290px]"
    : isRTL
    ? "lg:mr-[90px]"
    : "lg:ml-[90px]";

  return (
    <div className="min-h-screen overflow-x-hidden xl:flex">
      {/* Sidebar and Backdrop */}
      <DynamicSidebar 
        navigation={navigation}
        basePathPrefix={basePathPrefix}
      />
      <Backdrop />
      
      {/* Main Content Area */}
      <div
        className={`flex-1 transition-all duration-300 ease-in-out print:!m-0 ${mainContentMargin}`}
      >
        {/* Header */}
        <div className="print:hidden">
          <AppHeader />
        </div>

        {/* Page Content */}
        <div className="p-4 mx-auto max-w-(--breakpoint-2xl) md:p-6 lg:p-7 page-shell print:p-0">
          {children}
        </div>
      </div>
    </div>
  );
}
