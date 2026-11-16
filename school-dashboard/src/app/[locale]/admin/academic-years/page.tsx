"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  useAcademicYearList,
  useDeleteAcademicYear,
} from "@/lib/api/hooks/use-academic-years";
import { AcademicYearTable } from "@/features/academic-years/components/AcademicYearTable";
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

  const { data, isLoading } = useAcademicYearList({ page, limit });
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
          <Button
            onClick={() => router.push(`/${locale}/admin/academic-years/new`)}
            startIcon={<PlusIcon className="h-5 w-5" />}
          >
            {t("new")}
          </Button>
        }
      />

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
        basePath="/admin"
      />
    </div>
  );
}
