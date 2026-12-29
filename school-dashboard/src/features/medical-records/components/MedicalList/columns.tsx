"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { format } from "date-fns";
import { UserCircle, Stethoscope } from "lucide-react";
import type { ColumnDef } from "@/components/ui/data-table/types";
import type { MedicalRecordEntity } from "@/types/medical-records";
import type { MedicalActionsProps } from "./MedicalActions";
import { StudentNameWithCode } from '@/components/common/StudentNameWithCode';

interface UseColumnsOptions {
  locale: string;
  ActionsComponent: React.ComponentType<MedicalActionsProps>;
}

export function useMedicalColumns({ locale, ActionsComponent }: UseColumnsOptions): ColumnDef<MedicalRecordEntity>[] {
  const t = useTranslations("medicalRecords");
  const isAr = locale === "ar";

  return [
    {
      id: "student",
      header: t("columns.student"),
      accessor: (row) => row.student?.fullName ?? row.studentId,
      cell: (row) => {
        const name = isAr && row.student?.nameAr ? row.student.nameAr : row.student?.fullName ?? "-";
        const grade = isAr && row.student?.gradeLevel?.nameAr
          ? row.student.gradeLevel.nameAr
          : row.student?.gradeLevel?.name;
        const cls = isAr && row.student?.class?.nameAr
          ? row.student.class.nameAr
          : row.student?.class?.name;

        return (
          <div className="flex items-center gap-2.5">
            {row.student?.avatar ? (
              <img
                src={row.student.avatar}
                alt={name}
                className="h-8 w-8 flex-shrink-0 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-surface-secondary">
                <UserCircle className="h-5 w-5 text-text-muted" />
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-text-primary"><StudentNameWithCode name={name} code={row.student?.studentCode} /></p>
              {(grade || cls) && (
                <p className="truncate text-xs text-text-muted">{[grade, cls].filter(Boolean).join(" • ")}</p>
              )}
            </div>
          </div>
        );
      },
    },
    {
      id: "diagnosis",
      header: t("columns.diagnosis"),
      accessor: (row) => row.diagnosis,
      cell: (row) => (
        <div className="flex items-start gap-2">
          <Stethoscope className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-info-500" />
          <p className="max-w-[200px] truncate text-sm text-text-primary">{row.diagnosis}</p>
        </div>
      ),
    },
    {
      id: "treatment",
      header: t("columns.treatment"),
      accessor: (row) => row.treatment ?? "-",
      cell: (row) =>
        row.treatment ? (
          <p className="max-w-[160px] truncate text-sm text-text-secondary">{row.treatment}</p>
        ) : (
          <span className="text-xs text-text-muted">-</span>
        ),
    },
    {
      id: "doctor",
      header: t("columns.doctor"),
      accessor: (row) => row.doctorName ?? "-",
      cell: (row) => {
        const name = isAr && row.doctorNameAr ? row.doctorNameAr : row.doctorName;
        return name ? (
          <span className="text-sm text-text-secondary">{name}</span>
        ) : (
          <span className="text-xs text-text-muted">-</span>
        );
      },
    },
    {
      id: "date",
      header: t("columns.date"),
      accessor: (row) => row.date,
      cell: (row) => (
        <span className="whitespace-nowrap text-sm text-text-secondary">
          {row.date ? format(new Date(row.date), "MMM d, yyyy") : "-"}
        </span>
      ),
    },
    {
      id: "actions",
      header: t("columns.actions"),
      align: "center",
      headerClassName: "text-center",
      cell: (row) => <ActionsComponent record={row} />,
    },
  ];
}
