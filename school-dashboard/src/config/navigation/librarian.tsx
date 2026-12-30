import { Icons } from "@/config/navigation";
import { NavigationConfig } from "./types";
import React from "react";

// Librarian navigation — absolute paths to real, API-backed screens only.
export const librarianNavigation: NavigationConfig = {
  main: [
    { key: "dashboard", icon: <Icons.Dashboard />, path: "/staff" },
    {
      key: "library",
      icon: <Icons.Library />,
      subItems: [
        { key: "allBooks", path: "/admin/library/books" },
        { key: "addBook", path: "/admin/library/books/new" },
        { key: "allBorrowings", path: "/admin/library/borrowings" },
      ],
    },
  ],
  academic: [],
  management: [
    { key: "operationalRequests", icon: <Icons.Calendar />, path: "/staff/requests" },
  ],
  reports: [
    {
      key: "libraryReports",
      icon: <Icons.Reports />,
      subItems: [{ key: "libraryReports", path: "/admin/reports/library" }],
    },
  ],
  settings: [
    { key: "notifications", icon: <Icons.Notifications />, path: "/notifications" },
    { key: "profile", icon: <Icons.Profile />, path: "/profile" },
  ],
};
