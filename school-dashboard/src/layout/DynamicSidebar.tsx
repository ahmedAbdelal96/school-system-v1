"use client";

import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import Image from "next/image";
import { useSidebar } from "@/stores";
import { useAuthStore } from "@/stores/auth-store";
import { useLocale, useTranslations } from "next-intl";
import { ChevronDownIcon } from "../icons/index";
import SidebarWidget from "./SidebarWidget";
import { NavigationConfig, NavItem } from "@/config/navigation-items";
import { isNavPathActive, resolveNavPath } from "@/config/navigation/path-utils";

interface DynamicSidebarProps {
  navigation: NavigationConfig;
  basePathPrefix?: string;
}

/**
 * Dynamic Sidebar Component
 * Sidebar ديناميكي يستقبل محتوى القوائم كـ props
 */
const DynamicSidebar: React.FC<DynamicSidebarProps> = ({
  navigation: navigationProp,
  basePathPrefix = ""
}) => {
  const { isExpanded, isMobileOpen, isHovered, setIsHovered, toggleSidebar } = useSidebar();
  const { user } = useAuthStore();
  // Items may declare `roles`; hide those the signed-in role cannot
  // use (e.g. year close, tax settings). Unknown role (still loading)
  // shows everything — the server remains the authority and screens
  // render an honest no-permission state on 403.
  const navigation = useMemo<NavigationConfig>(() => {
    const roles = user?.roles ?? [];
    if (roles.length === 0) return navigationProp;
    const canSee = (itemRoles?: string[]) =>
      !itemRoles || itemRoles.length === 0 || itemRoles.some((role) => roles.includes(role));
    const filterSection = (items: NavItem[] = []) =>
      items
        .filter((item) => canSee(item.roles))
        .map((item) =>
          item.subItems
            ? { ...item, subItems: item.subItems.filter((sub) => canSee(sub.roles)) }
            : item,
        )
        .filter((item) => !item.subItems || item.subItems.length > 0);
    return {
      main: filterSection(navigationProp.main),
      academic: filterSection(navigationProp.academic),
      management: filterSection(navigationProp.management),
      reports: filterSection(navigationProp.reports),
      settings: filterSection(navigationProp.settings),
    };
  }, [navigationProp, user?.roles]);
  const pathname = usePathname();
  const locale = useLocale();
  const t = useTranslations("navigation");
  // Finance-operations screens ship their nav labels in their own namespace
  // (financeOperations.nav.*) so navigation.json stays untouched.
  const tFinanceOps = useTranslations("financeOperations");
  // Printing screens likewise ship their nav labels in printing.nav.*.
  const tPrinting = useTranslations("printing");
  const navLabel = (namespace: string, key: string) =>
    t.has(`${namespace}.${key}`)
      ? t(`${namespace}.${key}`)
      : tFinanceOps.has(`nav.${key}`)
        ? tFinanceOps(`nav.${key}`)
        : tPrinting.has(`nav.${key}`)
          ? tPrinting(`nav.${key}`)
          : t(`${namespace}.${key}`);
  const isRTL = locale === "ar";

  // Remove locale prefix from pathname for matching
  const pathWithoutLocale = pathname.replace(`/${locale}`, "") || "/";

  // Submenu state
  const [openSubmenu, setOpenSubmenu] = useState<{
    type: "main" | "academic" | "management" | "reports" | "settings";
    index: number;
  } | null>(null);

  const subMenuRefs = useRef<{ [key: string]: HTMLElement | null }>({});

  // Check if path is active
  const isActive = useCallback(
    (path: string) => {
      const fullPath = resolveNavPath(path, basePathPrefix);
      return isNavPathActive(pathWithoutLocale, fullPath);
    },
    [pathWithoutLocale, basePathPrefix]
  );

  // Toggle submenu
  const handleSubmenuToggle = (
    index: number,
    menuType: "main" | "academic" | "management" | "reports" | "settings"
  ) => {
    if (openSubmenu?.type === menuType && openSubmenu?.index === index) {
      setOpenSubmenu(null);
    } else {
      setOpenSubmenu({ type: menuType, index });
    }
  };

  // Auto-open submenu if active path
  useEffect(() => {
    const checkActiveSubmenu = () => {
      // Check main items
      navigation.main.forEach((nav, index) => {
        if (nav.subItems?.some((sub) => isActive(sub.path))) {
          setOpenSubmenu({ type: "main", index });
        }
      });

      // Check academic items
      navigation.academic?.forEach((nav, index) => {
        if (nav.subItems?.some((sub) => isActive(sub.path))) {
          setOpenSubmenu({ type: "academic", index });
        }
      });

      // Check management items
      navigation.management?.forEach((nav, index) => {
        if (nav.subItems?.some((sub) => isActive(sub.path))) {
          setOpenSubmenu({ type: "management", index });
        }
      });

      // Check reports items
      navigation.reports?.forEach((nav, index) => {
        if (nav.subItems?.some((sub) => isActive(sub.path))) {
          setOpenSubmenu({ type: "reports", index });
        }
      });

      // Check settings items
      navigation.settings.forEach((nav, index) => {
        if (nav.subItems?.some((sub) => isActive(sub.path))) {
          setOpenSubmenu({ type: "settings", index });
        }
      });
    };

    checkActiveSubmenu();
  }, [pathname, isActive, navigation]);

  // Render menu items
  const renderMenuItems = (
    navItems: NavItem[],
    menuType: "main" | "academic" | "management" | "reports" | "settings",
    namespace: string
  ) => (
    <ul className="flex flex-col gap-1.5">
      {navItems.map((nav, index) => (
        <li key={nav.key}>
          {nav.subItems ? (
            <button
              onClick={() => handleSubmenuToggle(index, menuType)}
              className={`menu-item group  ${
                openSubmenu?.type === menuType && openSubmenu?.index === index
                  ? "menu-item-active"
                  : "menu-item-inactive"
              } cursor-pointer ${
                !isExpanded && !isHovered
                  ? "lg:justify-center"
                  : "lg:justify-start"
              }`}
            >
              <span
                className={` ${
                  openSubmenu?.type === menuType && openSubmenu?.index === index
                    ? "menu-item-icon-active"
                    : "menu-item-icon-inactive"
                }`}
              >
                {nav.icon}
              </span>
              {(isExpanded || isHovered || isMobileOpen) && (
                <span className={`menu-item-text`}>{navLabel(namespace, nav.key)}</span>
              )}
              {(isExpanded || isHovered || isMobileOpen) && (
                <ChevronDownIcon
                  className={`${isRTL ? "mr-auto" : "ml-auto"} w-5 h-5 transition-transform duration-200  ${
                    openSubmenu?.type === menuType &&
                    openSubmenu?.index === index
                      ? "rotate-180 text-text-brand"
                      : ""
                  }`}
                />
              )}
            </button>
          ) : (
            nav.path && (
              <Link
                href={resolveNavPath(nav.path, basePathPrefix)}
                className={`menu-item group ${
                  isActive(nav.path) ? "menu-item-active" : "menu-item-inactive"
                }`}
              >
                <span
                  className={`${
                    isActive(nav.path)
                      ? "menu-item-icon-active"
                      : "menu-item-icon-inactive"
                  }`}
                >
                  {nav.icon}
                </span>
                {(isExpanded || isHovered || isMobileOpen) && (
                  <span className={`menu-item-text`}>{navLabel(namespace, nav.key)}</span>
                )}
              </Link>
            )
          )}
          {nav.subItems && (isExpanded || isHovered || isMobileOpen) && (
            <div
              ref={(el) => {
                subMenuRefs.current[`${menuType}-${index}`] = el;
              }}
              className={`overflow-hidden transition-all duration-300 ${
                openSubmenu?.type === menuType && openSubmenu?.index === index
                  ? "max-h-[520px]"
                  : "max-h-0"
              }`}
            >
              <ul className={`mt-2 space-y-1 ${isRTL ? "mr-9" : "ml-9"}`}>
                {nav.subItems.map((subItem) => (
                  <li key={subItem.key}>
                    <Link
                      href={resolveNavPath(subItem.path, basePathPrefix)}
                      className={`menu-dropdown-item ${
                        isActive(subItem.path)
                          ? "menu-dropdown-item-active"
                          : "menu-dropdown-item-inactive"
                      }`}
                    >
                      {navLabel(namespace, subItem.key)}
                      <span className={`flex items-center gap-1 ${isRTL ? "mr-auto" : "ml-auto"}`}>
                        {subItem.new && (
                          <span
                            className={`${isRTL ? "mr-auto" : "ml-auto"} ${
                              isActive(subItem.path)
                                ? "menu-dropdown-badge-active"
                                : "menu-dropdown-badge-inactive"
                            } menu-dropdown-badge `}
                          >
                            new
                          </span>
                        )}
                        {subItem.pro && (
                          <span
                            className={`${isRTL ? "mr-auto" : "ml-auto"} ${
                              isActive(subItem.path)
                                ? "menu-dropdown-badge-active"
                                : "menu-dropdown-badge-inactive"
                            } menu-dropdown-badge `}
                          >
                            pro
                          </span>
                        )}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </li>
      ))}
    </ul>
  );

  return (
    <aside
      className={`fixed mt-16 flex flex-col lg:mt-0 top-0 px-4 ${isRTL ? "right-0 border-l" : "left-0 border-r"} bg-surface-elevated text-text-primary h-screen transition-all duration-300 ease-in-out z-50 border-border-light shadow-theme-xs
        ${
          isExpanded || isMobileOpen
            ? "w-[290px]"
            : isHovered
            ? "w-[290px]"
            : "w-[90px]"
        }
        ${isMobileOpen ? "translate-x-0" : isRTL ? "translate-x-full" : "-translate-x-full"}
        ${isRTL ? "lg:-translate-x-0" : "lg:translate-x-0"}`}
      onMouseEnter={() => !isExpanded && setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div
        className="py-4 px-1 flex w-full justify-center"
      >
        <Link href={resolveNavPath("/", basePathPrefix)} className="flex w-full items-center justify-center rounded-xl px-2 py-2 hover:bg-surface-tertiary/50 transition-colors">
          {isExpanded || isHovered || isMobileOpen ? (
            <>
              <Image
                className="dark:hidden w-full max-w-[190px] h-auto object-contain"
                src="/images/logo/logo-light.png"
                alt="Logo"
                width={190}
                height={60}
              />
              <Image
                className="hidden dark:block w-full max-w-[190px] h-auto object-contain"
                src="/images/logo/logo-dark.png"
                alt="Logo"
                width={190}
                height={60}
              />
            </>
          ) : (
            <Image
              src="/images/logo/logo-icon.svg"
              alt="Logo"
              width={32}
              height={32}
              style={{ width: "auto", height: "auto" }}
            />
          )}
        </Link>
      </div>
      <div className="flex flex-col overflow-y-auto duration-300 ease-linear no-scrollbar pb-4">
        <nav className="mb-6">
          <div className="flex flex-col gap-5">
            {/* القائمة الرئيسية */}
            {navigation.main.length > 0 && (
              <div>
                <h2
                  className={`mb-3 px-2 text-[11px] uppercase tracking-[0.08em] flex leading-[20px] text-text-muted ${
                    !isExpanded && !isHovered
                      ? "lg:justify-center"
                      : "justify-start"
                  }`}
                >
                  {isExpanded || isHovered || isMobileOpen ? (
                    t("main.menu", { defaultValue: "القائمة" })
                  ) : (
                    <span className="w-5 h-5 flex items-center justify-center">•••</span>
                  )}
                </h2>
                {renderMenuItems(navigation.main, "main", "main")}
              </div>
            )}

            {/* الأكاديمي */}
            {navigation.academic && navigation.academic.length > 0 && (
              <div className="">
                <h2
                  className={`mb-3 px-2 text-[11px] uppercase tracking-[0.08em] flex leading-[20px] text-text-muted ${
                    !isExpanded && !isHovered
                      ? "lg:justify-center"
                      : "justify-start"
                  }`}
                >
                  {isExpanded || isHovered || isMobileOpen ? (
                    t("academic.title")
                  ) : (
                    <span className="w-5 h-5 flex items-center justify-center">•••</span>
                  )}
                </h2>
                {renderMenuItems(navigation.academic, "academic", "academic")}
              </div>
            )}

            {/* الإدارة */}
            {navigation.management && navigation.management.length > 0 && (
              <div className="">
                <h2
                  className={`mb-3 px-2 text-[11px] uppercase tracking-[0.08em] flex leading-[20px] text-text-muted ${
                    !isExpanded && !isHovered
                      ? "lg:justify-center"
                      : "justify-start"
                  }`}
                >
                  {isExpanded || isHovered || isMobileOpen ? (
                    t("management.title")
                  ) : (
                    <span className="w-5 h-5 flex items-center justify-center">•••</span>
                  )}
                </h2>
                {renderMenuItems(navigation.management, "management", "management")}
              </div>
            )}

            {/* التقارير */}
            {navigation.reports && navigation.reports.length > 0 && (
              <div className="">
                <h2
                  className={`mb-3 px-2 text-[11px] uppercase tracking-[0.08em] flex leading-[20px] text-text-muted ${
                    !isExpanded && !isHovered
                      ? "lg:justify-center"
                      : "justify-start"
                  }`}
                >
                  {isExpanded || isHovered || isMobileOpen ? (
                    t("reports.title")
                  ) : (
                    <span className="w-5 h-5 flex items-center justify-center">•••</span>
                  )}
                </h2>
                {renderMenuItems(navigation.reports, "reports", "reports")}
              </div>
            )}

            {/* الإعدادات */}
            {navigation.settings.length > 0 && (
              <div className="">
                <h2
                  className={`mb-3 px-2 text-[11px] uppercase tracking-[0.08em] flex leading-[20px] text-text-muted ${
                    !isExpanded && !isHovered
                      ? "lg:justify-center"
                      : "justify-start"
                  }`}
                >
                  {isExpanded || isHovered || isMobileOpen ? (
                    t("settings.title")
                  ) : (
                    <span className="w-5 h-5 flex items-center justify-center">•••</span>
                  )}
                </h2>
                {renderMenuItems(navigation.settings, "settings", "settings")}
              </div>
            )}
          </div>
        </nav>
        {isExpanded || isHovered || isMobileOpen ? <SidebarWidget /> : null}
      </div>
    </aside>
  );
};

export default DynamicSidebar;
