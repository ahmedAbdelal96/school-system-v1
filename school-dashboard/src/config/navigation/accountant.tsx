import { Icons } from "@/config/navigation";
import { NavigationConfig } from "./types";
import React from "react";

// Accountant navigation — absolute paths to real, API-backed screens only.
export const accountantNavigation: NavigationConfig = {
  main: [
    { key: "feesFinanceDesk", icon: <Icons.Money />, path: "/admin/fees-finance/desk" },
    { key: "dashboard", icon: <Icons.Dashboard />, path: "/staff" },
    {
      key: "feesFinance",
      icon: <Icons.Fees />,
      subItems: [
        { key: "feesFinanceDesk", path: "/admin/fees-finance/desk" },
        { key: "feesFinanceOverview", path: "/admin/fees-finance" },
        { key: "feesFinancePayments", path: "/admin/fees-finance/payments" },
        { key: "feesFinancePaymentPlans", path: "/admin/fees-finance/payment-plans" },
        { key: "feesFinanceAdjustments", path: "/admin/fees-finance/adjustments" },
        { key: "feesFinanceDayClose", path: "/admin/fees-finance/day-close" },
      ],
    },
  ],
  academic: [],
  management: [
    {
      // Labels live in financeOperations.nav.* (see DynamicSidebar fallback).
      key: "financeExpenses",
      icon: <Icons.Money />,
      subItems: [
        { key: "financeExpenses", path: "/admin/finance-expenses" },
        { key: "financePurchases", path: "/admin/finance-purchases" },
        { key: "payroll", path: "/admin/payroll" },
      ],
    },
    {
      key: "wallet",
      icon: <Icons.Payments />,
      subItems: [
        { key: "wallet", path: "/admin/fees-finance/wallet" },
        { key: "walletReview", path: "/admin/fees-finance/wallet-review" },
      ],
    },
    {
      key: "feesFinanceAccounting",
      icon: <Icons.Reports />,
      subItems: [
        { key: "feesFinanceLedger", path: "/admin/fees-finance/ledger" },
        { key: "feesFinanceAccounting", path: "/admin/fees-finance/accounting" },
        { key: "feesFinanceProfitAndLoss", path: "/admin/fees-finance/accounting/profit-and-loss" },
        { key: "feesFinanceBalanceSheet", path: "/admin/fees-finance/accounting/balance-sheet" },
      ],
    },
  ],
  reports: [
    {
      key: "financialReports",
      icon: <Icons.Reports />,
      subItems: [
        { key: "financialReports", path: "/admin/reports/finance" },
        { key: "incomeStatement", path: "/admin/income-statement" },
      ],
    },
  ],
  settings: [
    { key: "myPayslips", icon: <Icons.Money />, path: "/staff/my-payslips" },
    { key: "notifications", icon: <Icons.Notifications />, path: "/notifications" },
    { key: "profile", icon: <Icons.Profile />, path: "/profile" },
  ],
};
