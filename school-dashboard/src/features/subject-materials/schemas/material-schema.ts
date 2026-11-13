import { z } from "zod";

export const MATERIAL_TYPES = ["Link", "PDF", "Image", "Video", "Document"] as const;

export function materialSchema(t: (key: string) => string) {
  return z
    .object({
      subjectId: z.string().uuid(t("validation.subjectIdInvalid")).min(1, t("validation.subjectRequired")),
      teacherId: z.string().uuid(t("validation.teacherIdInvalid")).min(1, t("validation.teacherRequired")),
      title: z.string().min(1, t("validation.titleRequired")).max(255, t("validation.titleMax")),
      titleAr: z.string().max(255).optional().or(z.literal("")),
      description: z.string().max(2000).optional().or(z.literal("")),
      materialType: z.enum(MATERIAL_TYPES, { required_error: t("validation.typeRequired") }),
      fileUrl: z.string().optional().or(z.literal("")),
      externalUrl: z.string().url(t("validation.urlInvalid")).optional().or(z.literal("")),
      fileSize: z.number().min(0).optional(),
      isVisible: z.boolean(),
    })
    .superRefine((data, ctx) => {
      // Link type must have externalUrl
      if (data.materialType === "Link" && !data.externalUrl) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: t("validation.urlRequired"),
          path: ["externalUrl"],
        });
      }
      // Non-link types should have fileUrl or externalUrl
      if (data.materialType !== "Link" && !data.fileUrl && !data.externalUrl) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: t("validation.fileOrUrlRequired"),
          path: ["fileUrl"],
        });
      }
    });
}

export type MaterialFormValues = z.infer<ReturnType<typeof materialSchema>>;
