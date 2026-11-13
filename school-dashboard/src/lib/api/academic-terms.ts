import httpClient from './http-client';
import { AcademicTerm, CreateAcademicTermDTO, UpdateAcademicTermDTO } from '@/types/academic-terms';

export const academicTermsApi = {
  // Get all terms for a specific academic year
  getByYear: async (academicYearId: string): Promise<AcademicTerm[]> => {
    const response = await httpClient.get<AcademicTerm[]>(`/academic-terms?academicYearId=${academicYearId}`);
    return response.data;
  },

  // Create a new term
  create: async (data: CreateAcademicTermDTO): Promise<AcademicTerm> => {
    const response = await httpClient.post<AcademicTerm>('/academic-terms', data);
    return response.data;
  },

  // Update a term
  update: async (id: string, data: UpdateAcademicTermDTO): Promise<AcademicTerm> => {
    const response = await httpClient.patch<AcademicTerm>(`/academic-terms/${id}`, data);
    return response.data;
  },

  // Delete a term
  delete: async (id: string): Promise<void> => {
    await httpClient.delete(`/academic-terms/${id}`);
  },
};
