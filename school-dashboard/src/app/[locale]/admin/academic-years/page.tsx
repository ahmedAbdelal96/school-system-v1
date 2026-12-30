"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  useAcademicYearList,
  useDeleteAcademicYear,
} from "@/lib/api/hooks/use-academic-years";
import { AcademicYearTable } from "@/features/academic-years/components/AcademicYearTable";
import {
  AcademicYearLifecycleDialogs,
  type YearLifecycleAction,
} from "@/features/academic-years/components/AcademicYearLifecycleDialogs";
import PageHeader from "@/components/layout/PageHeader";
import Button from "@/components/ui/button/Button";
import { PlusIcon } from "lucide-react";

export default function AcademicYearsPage() {
  const t = useTranslations("academicYears");
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const { data, isLoading, isError, refetch } = useAcademicYearList({ page, limit });
  const [lifecycleAction, setLifecycleAction] = useState<YearLifecycleAction | null>(null);
  const deleteMutation = useDeleteAcademicYear();

  const handleDelete = async (id: string) => {
    if (window.confirm(t("messages.confirmDelete"))) {
      await deleteMutation.mutateAsync(id);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => router.push(`/${locale}/admin/academic-years/close`)}
            >
              {t("close.openAction")}
            </Button>
            <Button
              onClick={() => router.push(`/${locale}/admin/academic-years/new`)}
              startIcon={<PlusIcon className="h-5 w-5" />}
            >
              {t("new")}
            </Button>
          </>
        }
      />

      {isError ? (
        <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-error-300 bg-error-50 p-16 text-center dark:border-error-700 dark:bg-error-950">
          <p className="text-sm font-medium text-error-800 dark:text-error-100">
            {t("board.loadError")}
          </p>
          <Button variant="outline" onClick={() => refetch()}>
            {t("board.retry")}
          </Button>
        </div>
      ) : (
      <AcademicYearTable
        data={data?.data || []}
        loading={isLoading}
        total={data?.meta.total}
        page={data?.meta.page}
        limit={data?.meta.limit}
        totalPages={data?.meta.totalPages ?? 1}
        onPageChange={setPage}
        onPageSizeChange={(nextLimit) => {
          setLimit(nextLimit);
          setPage(1);
        }}
        onDelete={handleDelete}
        onActivate={(year) => setLifecycleAction({ type: "activate", year })}
        onCloseYear={(year) => setLifecycleAction({ type: "close", year })}
        onCopy={(year) => setLifecycleAction({ type: "copy", year })}
        basePath="/admin"
      />
      )}

      {lifecycleAction && (
        <AcademicYearLifecycleDialogs
          action={lifecycleAction}
          years={data?.data || []}
          onClose={() => setLifecycleAction(null)}
        />
      )}
    </div>
  );
}
