import { Icons } from "@/config/navigation";
import { NavigationConfig } from "./types";
import React from "react";

// Bus driver navigation — the driver portal home lists today's routes/trips.
export const busDriverNavigation: NavigationConfig = {
  main: [
    { key: "dashboard", icon: <Icons.Dashboard />, path: "/driver" },
  ],
  academic: [],
  management: [
    { key: "operationalRequests", icon: <Icons.Calendar />, path: "/staff/requests" },
  ],
  reports: [],
  settings: [
    { key: "notifications", icon: <Icons.Notifications />, path: "/notifications" },
    { key: "profile", icon: <Icons.Profile />, path: "/profile" },
  ],
};
