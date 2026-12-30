import { Icons } from "@/config/navigation";
import { NavigationConfig } from "./types";
import React from "react";

// Partner home: own offers/redemptions/settlements only (backend-scoped).
export const partnerNavigation: NavigationConfig = {
  main: [
    { key: "dashboard", icon: <Icons.Dashboard />, path: "/partner" },
    { key: "notifications", icon: <Icons.Notifications />, path: "/notifications" },
  ],
  academic: [],
  management: [],
  reports: [],
  settings: [
    { key: "profile", icon: <Icons.Profile />, path: "/profile" },
  ],
};

// Guest home: honest empty state, no school data.
export const guestNavigation: NavigationConfig = {
  main: [
    { key: "dashboard", icon: <Icons.Dashboard />, path: "/guest" },
    { key: "notifications", icon: <Icons.Notifications />, path: "/notifications" },
  ],
  academic: [],
  management: [],
  reports: [],
  settings: [
    { key: "profile", icon: <Icons.Profile />, path: "/profile" },
  ],
};
