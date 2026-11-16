import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import Input from "@/components/form/input/InputField";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  academicTermSchema,
  AcademicTermFormValues,
} from "../utils/term-validation";
import {
  CreateAcademicTermDTO,
  UpdateAcademicTermDTO,
  AcademicTerm,
} from "@/types/academic-terms";

interface TermFormProps {
  initialData?: AcademicTerm;
  academicYearId: string;
  schoolId?: string;
  onSubmit: (data: CreateAcademicTermDTO | UpdateAcademicTermDTO) => void;
  isLoading?: boolean;
  onCancel: () => void;
}

export const TermForm = ({
  initialData,
  academicYearId,
  schoolId,
  onSubmit,
  isLoading,
  onCancel,
}: TermFormProps) => {
  const t = useTranslations("academicYears"); // Reusing existing namespace for common labels

  const form = useForm<AcademicTermFormValues>({
    resolver: zodResolver(academicTermSchema(t)),
    defaultValues: {
      name: initialData?.name || "",
      nameAr: initialData?.nameAr || "",
      startDate: initialData?.startDate
        ? new Date(initialData.startDate)
        : undefined,
      endDate: initialData?.endDate ? new Date(initialData.endDate) : undefined,
    },
  });

  const handleSubmit = (values: AcademicTermFormValues) => {
    if (initialData) {
      onSubmit({
        ...values,
      });
    } else {
      onSubmit({
        ...values,
        schoolId: schoolId ?? "",
        academicYearId,
      });
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="form-shell">
        <div className="form-section">
          <div className="form-section-content grid grid-cols-1 gap-4 md:grid-cols-2">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("fields.name")}</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder={t("placeholders.name")}
                      disabled={isLoading}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="nameAr"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("fields.nameAr")}</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder={t("placeholders.nameAr")}
                      disabled={isLoading}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </div>

        <div className="form-section">
          <div className="form-section-content grid grid-cols-1 gap-4 md:grid-cols-2">
            <FormField
              control={form.control}
              name="startDate"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel>{t("fields.startDate")}</FormLabel>
                  <FormControl>
                    <DatePicker
                      value={
                        field.value
                          ? field.value.toISOString().split("T")[0]
                          : ""
                      }
                      onChange={(value) =>
                        field.onChange(
                          value ? new Date(`${value}T00:00:00`) : undefined,
                        )
                      }
                      disabled={isLoading}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="endDate"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel>{t("fields.endDate")}</FormLabel>
                  <FormControl>
                    <DatePicker
                      value={
                        field.value
                          ? field.value.toISOString().split("T")[0]
                          : ""
                      }
                      onChange={(value) =>
                        field.onChange(
                          value ? new Date(`${value}T00:00:00`) : undefined,
                        )
                      }
                      disabled={isLoading}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </div>

        <div className="form-actions">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={isLoading}
          >
            {t("actions.cancel")}
          </Button>
          <Button type="submit" disabled={isLoading}>
            {initialData ? t("actions.saveChanges") : t("actions.create")}
          </Button>
        </div>
      </form>
    </Form>
  );
};
