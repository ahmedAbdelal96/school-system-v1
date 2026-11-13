
import { Icons } from "@/config/navigation";
import { NavigationConfig } from "./types";
import React from "react";

// Bus Driver Navigation
export const busDriverNavigation: NavigationConfig = {
  main: [
    { key: "dashboard", icon: <Icons.Dashboard />, path: "/dashboard" },
    {
      key: "myRoute",
      icon: <Icons.Route />,
      path: "/transport/my-route",
    },
    {
      key: "students",
      icon: <Icons.Students />,
      path: "/transport/students",
    },
  ],
  academic: [],
  management: [
    {
      key: "attendance",
      icon: <Icons.Attendance />,
      subItems: [
        { key: "pickupAttendance", path: "/transport/attendance/pickup" },
        { key: "dropAttendance", path: "/transport/attendance/drop" },
      ],
    },
  ],
  reports: [],
  settings: [
    { key: "profile", icon: <Icons.Profile />, path: "/profile" },
    { key: "notifications", icon: <Icons.Notifications />, path: "/notifications" },
    {
        key: "announcements",
        icon: <Icons.Announcements />,
        path: "/announcements",
    },
  ],
};
