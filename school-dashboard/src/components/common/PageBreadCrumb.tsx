"use client";

import { Link } from "@/i18n/navigation";
import React from "react";
import { useLocale } from "next-intl";

interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface BreadcrumbProps {
  pageTitle: string;
  items?: BreadcrumbItem[];
}

const PageBreadcrumb: React.FC<BreadcrumbProps> = ({ pageTitle, items }) => {
  const locale = useLocale();
  const isRTL = locale === "ar";

  const fallbackItems: BreadcrumbItem[] = [
    { label: isRTL ? "الرئيسية" : "Home", href: "/" },
    { label: pageTitle },
  ];

  const breadcrumbItems = items && items.length > 0 ? items : fallbackItems;

  return (
    <div className="page-header mb-6">
      <h2 className="text-xl md:text-2xl font-bold text-text-primary">{pageTitle}</h2>

      <nav>
        <ol className="flex items-center gap-1.5 text-sm">
          {breadcrumbItems.map((item, index) => {
            const isLast = index === breadcrumbItems.length - 1;

            return (
              <li key={`${item.label}-${index}`} className="inline-flex items-center gap-1.5">
                {item.href && !isLast ? (
                  <Link
                    className="inline-flex items-center gap-1.5 text-text-muted hover:text-text-primary transition-colors"
                    href={item.href}
                  >
                    {item.label}
                  </Link>
                ) : (
                  <span className={isLast ? "text-text-secondary font-medium" : "text-text-muted"}>
                    {item.label}
                  </span>
                )}

                {!isLast ? (
                  <svg
                    className="stroke-current text-text-muted"
                    width="17"
                    height="16"
                    viewBox="0 0 17 16"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d={
                        isRTL
                          ? "M10.9235 12.667L6.7568 8.50033L10.9235 4.33366"
                          : "M6.0765 12.667L10.2432 8.50033L6.0765 4.33366"
                      }
                      strokeWidth="1.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : null}
              </li>
            );
          })}
        </ol>
      </nav>
    </div>
  );
};

export const PageBreadCrumb = PageBreadcrumb;
export default PageBreadcrumb;
