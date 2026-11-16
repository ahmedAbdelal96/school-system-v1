import { useState } from "react";
import { useTranslations } from "next-intl";
import Button from "@/components/ui/button/Button";
import { Plus, Edit, Trash2 } from "lucide-react";
import {
  useAcademicTerms,
  useCreateAcademicTerm,
  useUpdateAcademicTerm,
  useDeleteAcademicTerm,
} from "@/lib/api/hooks/use-academic-terms";
import { TermForm } from "./TermForm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/utils";
import Badge from "@/components/ui/badge/Badge";
import { AcademicTerm } from "@/types/academic-terms";
import { useMe } from "@/lib/api/hooks/use-me";
import { getStatusBadgeVariant, toAppStatus } from "@/shared/ui/status-badge";

interface TermListProps {
  academicYearId: string;
}

export const TermList = ({ academicYearId }: TermListProps) => {
  const t = useTranslations("academicYears");
  const { data: terms, isLoading } = useAcademicTerms(academicYearId);
  const { mutate: createTerm, isPending: isCreating } = useCreateAcademicTerm();
  const { mutate: updateTerm, isPending: isUpdating } = useUpdateAcademicTerm();
  const { mutate: deleteTerm, isPending: isDeleting } = useDeleteAcademicTerm();
  const { data: user } = useMe();

  const [isAdding, setIsAdding] = useState(false);
  const [editingTerm, setEditingTerm] = useState<AcademicTerm | null>(null);

  if (isLoading) return <div>Loading terms...</div>;

  return (
    <Card className="mt-8">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>{t("details.terms")}</CardTitle>
        {!isAdding && !editingTerm && (
          <Button
            onClick={() => setIsAdding(true)}
            size="sm"
            disabled={!user?.user?.schoolId}
          >
            <Plus className="mr-2 h-4 w-4" />
            {t("actions.addTerm")}
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {isAdding && (
          <div className="mb-6">
            <TermForm
              academicYearId={academicYearId}
              schoolId={user?.user?.schoolId ?? undefined}
              onSubmit={(data) => {
                createTerm(data as any, {
                  onSuccess: () => setIsAdding(false),
                });
              }}
              isLoading={isCreating}
              onCancel={() => setIsAdding(false)}
            />
          </div>
        )}

        {editingTerm && (
          <div className="mb-6">
            <TermForm
              initialData={editingTerm}
              academicYearId={academicYearId}
              onSubmit={(data) => {
                updateTerm(
                  { id: editingTerm.id, data },
                  { onSuccess: () => setEditingTerm(null) },
                );
              }}
              isLoading={isUpdating}
              onCancel={() => setEditingTerm(null)}
            />
          </div>
        )}

        <div className="space-y-4">
          {terms?.length === 0 && !isAdding && (
            <p className="text-muted-foreground text-center py-4">
              {t("messages.noTerms")}
            </p>
          )}

          {terms?.map((term) => (
            <div
              key={term.id}
              className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50 transition-colors"
            >
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-semibold text-lg">{term.name}</h4>
                  {term.nameAr && (
                    <span className="text-sm text-gray-500">
                      ({term.nameAr})
                    </span>
                  )}
                  <Badge
                    variant={getStatusBadgeVariant(
                      toAppStatus(
                        term.status === "active" ? "active" : "archived",
                      ),
                    )}
                  >
                    {term.status || "active"}
                  </Badge>
                </div>
                <div className="text-sm text-gray-500 flex gap-4 mt-1">
                  <span>
                    {formatDate(term.startDate)} - {formatDate(term.endDate)}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setEditingTerm(term)}
                  disabled={isAdding || !!editingTerm}
                >
                  <Edit className="h-4 w-4 text-blue-500" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    if (confirm(t("messages.confirmDelete")))
                      deleteTerm(term.id);
                  }}
                  disabled={isDeleting}
                >
                  <Trash2 className="h-4 w-4 text-red-500" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};
