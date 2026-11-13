import { useQuery } from '@tanstack/react-query';
import { academicApi } from '../academic';

export const academicKeys = {
  all: ['academic'] as const,
  gradeLevels: (filters?: any) => [...academicKeys.all, 'grade-levels', filters] as const,
  classes: (filters?: any) => [...academicKeys.all, 'classes', filters] as const,
  classesByGrade: (gradeLevelId: string) => [...academicKeys.all, 'classes-by-grade', gradeLevelId] as const,
};

// ==================== Grade Levels ====================

export function useGradeLevels(schoolId?: string) {
  return useQuery({
    queryKey: academicKeys.gradeLevels({ schoolId }),
    queryFn: async () => {
      const params = schoolId ? { schoolId, limit: 100 } : { limit: 100 }; // Fetch all
      const response = await academicApi.getGradeLevels(params);
      return response.data; // Expecting { data: [...], meta: ... }
    },
    enabled: true, // Always fetch if hook is used, or maybe !schoolId if it's required? The API handles it.
  });
}

// ==================== Classes ====================

export function useClassesByGrade(gradeLevelId?: string) {
  return useQuery({
    queryKey: academicKeys.classesByGrade(gradeLevelId || ''),
    queryFn: async () => {
      if (!gradeLevelId) return [];
      const response = await academicApi.getClassesByGrade(gradeLevelId);
      const data = response.data;
      if (Array.isArray(data)) return data;
      if (Array.isArray((data as any)?.data)) return (data as any).data;
      return [];
    },
    enabled: !!gradeLevelId,
  });
}
