
import { Icons } from "@/config/navigation";
import { NavigationConfig } from "./types";
import React from "react";

// Accountant Navigation
export const accountantNavigation: NavigationConfig = {
  main: [
    { key: "dashboard", icon: <Icons.Dashboard />, path: "/dashboard" },
    {
      key: "fees",
      icon: <Icons.Fees />,
      subItems: [
        { key: "feeStructure", path: "/fees/structure" },
        { key: "feeCollection", path: "/fees/collection" },
        { key: "pendingFees", path: "/fees/pending" },
        { key: "scholarships", path: "/fees/scholarships" },
      ],
    },
  ],
  academic: [],
  management: [
    {
      key: "payments",
      icon: <Icons.Payments />,
      subItems: [
        { key: "receivePayment", path: "/payments/receive" },
        { key: "paymentHistory", path: "/payments/history" },
        { key: "refunds", path: "/payments/refunds" },
      ],
    },
    {
      key: "expenses",
      icon: <Icons.Expenses />,
      subItems: [
        { key: "allExpenses", path: "/expenses" },
        { key: "addExpense", path: "/expenses/new" },
        { key: "categories", path: "/expenses/categories" },
      ],
    },
  ],
  reports: [
    {
      key: "financialReports",
      icon: <Icons.Reports />,
      subItems: [
        { key: "incomeReport", path: "/reports/income" },
        { key: "expenseReport", path: "/reports/expenses" },
        { key: "balanceSheet", path: "/reports/balance" },
        { key: "dailyCollection", path: "/reports/daily" },
      ],
    },
  ],
  settings: [
    { key: "profile", icon: <Icons.Profile />, path: "/profile" },
    { key: "notifications", icon: <Icons.Notifications />, path: "/notifications" },
  ],
};
