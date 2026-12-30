import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { academicYearsApi } from "@/lib/api/academic-years";
import { fetchAllAcademicYears } from "@/lib/api/entity-lookups";
import {
  CreateAcademicYearDto,
  UpdateAcademicYearDto,
} from "@/types/academic-years";
import { academicTermsApi } from "@/lib/api/academic-terms";
import { toast } from "sonner";

// Keys
export const academicYearKeys = {
  all: ["academic-years"] as const,
  lists: () => [...academicYearKeys.all, "list"] as const,
  list: (params: any) => [...academicYearKeys.lists(), params] as const,
  current: () => [...academicYearKeys.all, "current"] as const,
  details: () => [...academicYearKeys.all, "detail"] as const,
  detail: (id: string) => [...academicYearKeys.details(), id] as const,
};

// Hooks

export function useAcademicYearList(params?: {
  page?: number;
  limit?: number;
  search?: string;
}) {
  return useQuery({
    queryKey: academicYearKeys.list(params),
    queryFn: () => academicYearsApi.getAll(params),
    placeholderData: (previousData) => previousData,
  });
}

/** All academic years (every page) for structural year pickers. */
export function useAllAcademicYears(
  params?: { search?: string },
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: [...academicYearKeys.lists(), "all-pages", params ?? {}] as const,
    queryFn: async () => {
      const data = await fetchAllAcademicYears(params);
      return { data, total: data.length };
    },
    enabled: options?.enabled ?? true,
    placeholderData: (previousData) => previousData,
  });
}

// Backward-compatible hook consumed by calendar pages.
// Returns terms under a stable shape { data: [...] } to match existing usage.
export function useAcademicTerms(academicYearId?: string) {
  return useQuery({
    queryKey: ["academic-terms", academicYearId || "all"],
    queryFn: async () => {
      if (!academicYearId) {
        return { data: [] as any[] };
      }
      const data = await academicTermsApi.getByYear(academicYearId);
      return { data };
    },
  });
}

export function useAcademicYear(id: string) {
  return useQuery({
    queryKey: academicYearKeys.detail(id),
    queryFn: () => academicYearsApi.getOne(id),
    enabled: !!id,
  });
}

export function useCurrentAcademicYear() {
  return useQuery({
    queryKey: academicYearKeys.current(),
    queryFn: academicYearsApi.getCurrent,
  });
}

export function useCreateAcademicYear() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateAcademicYearDto) => academicYearsApi.create(data),
    onSuccess: () => {
      toast.success("Academic Year created successfully");
      queryClient.invalidateQueries({ queryKey: academicYearKeys.lists() });
      queryClient.invalidateQueries({ queryKey: academicYearKeys.current() });
    },
    onError: (error: any) => {
      toast.error(
        error.response?.data?.message || "Failed to create academic year",
      );
    },
  });
}

export function useUpdateAcademicYear() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateAcademicYearDto }) =>
      academicYearsApi.update(id, data),
    onSuccess: () => {
      toast.success("Academic Year updated successfully");
      queryClient.invalidateQueries({ queryKey: academicYearKeys.lists() });
      queryClient.invalidateQueries({ queryKey: academicYearKeys.details() });
      queryClient.invalidateQueries({ queryKey: academicYearKeys.current() });
    },
    onError: (error: any) => {
      toast.error(
        error.response?.data?.message || "Failed to update academic year",
      );
    },
  });
}

export function useDeleteAcademicYear() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => academicYearsApi.delete(id),
    onSuccess: () => {
      toast.success("Academic Year deleted successfully");
      queryClient.invalidateQueries({ queryKey: academicYearKeys.lists() });
      queryClient.invalidateQueries({ queryKey: academicYearKeys.current() });
    },
    onError: (error: any) => {
      toast.error(
        error.response?.data?.message || "Failed to delete academic year",
      );
    },
  });
}
