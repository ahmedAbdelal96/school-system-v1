
import { Icons } from "@/config/navigation";
import { NavigationConfig } from "./types";
import React from "react";

// Librarian Navigation
export const librarianNavigation: NavigationConfig = {
  main: [
    { key: "dashboard", icon: <Icons.Dashboard />, path: "/dashboard" },
    {
      key: "library",
      icon: <Icons.Library />,
      subItems: [
        { key: "allBooks", path: "/library/books" },
        { key: "addBook", path: "/library/books/new" },
        { key: "categories", path: "/library/categories" },
      ],
    },
  ],
  academic: [
    {
      key: "circulation",
      icon: <Icons.Circulation />,
      subItems: [
        { key: "issueBook", path: "/library/issue" },
        { key: "returnBook", path: "/library/return" },
        { key: "issuedBooks", path: "/library/issued" },
        { key: "overdueBooks", path: "/library/overdue" },
      ],
    },
  ],
  management: [
    {
      key: "inventory",
      icon: <Icons.Inventory />,
      subItems: [
        { key: "stockReport", path: "/library/inventory" },
        { key: "lostDamaged", path: "/library/lost-damaged" },
      ],
    },
  ],
  reports: [
    {
      key: "reports",
      icon: <Icons.Reports />,
      subItems: [
        { key: "circulationReport", path: "/library/reports/circulation" },
        { key: "popularBooks", path: "/library/reports/popular" },
      ],
    },
  ],
  settings: [
    { key: "profile", icon: <Icons.Profile />, path: "/profile" },
    { key: "notifications", icon: <Icons.Notifications />, path: "/notifications" },
  ],
};
