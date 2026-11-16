import api from "./http-client";
import {
  AcademicYearEntity,
  AcademicYearListResponse,
  CreateAcademicYearDto,
  UpdateAcademicYearDto,
} from "@/types/academic-years";

const BASE_URL = "/academic-years";

export const academicYearsApi = {
  // Get all academic years
  getAll: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
  }) => {
    const { data } = await api.get<AcademicYearListResponse>(BASE_URL, {
      params,
    });
    return data;
  },

  // Get single academic year
  getOne: async (id: string) => {
    const { data } = await api.get<AcademicYearEntity>(`${BASE_URL}/${id}`);
    return data;
  },
  getCurrent: async () => {
    const { data } = await api.get<AcademicYearEntity | null>(
      `${BASE_URL}/current`,
    );
    return data;
  },

  // Create academic year
  create: async (data: CreateAcademicYearDto) => {
    const { data: created } = await api.post<AcademicYearEntity>(
      BASE_URL,
      data,
    );
    return created;
  },

  // Update academic year
  update: async (id: string, data: UpdateAcademicYearDto) => {
    const { data: updated } = await api.patch<AcademicYearEntity>(
      `${BASE_URL}/${id}`,
      data,
    );
    return updated;
  },

  // Delete academic year
  delete: async (id: string) => {
    await api.delete(`${BASE_URL}/${id}`);
  },

  // Toggle active status (if applicable, typically there's a specific endpoint or field)
  // For now, assuming basic CRUD as per backend analysis
};
