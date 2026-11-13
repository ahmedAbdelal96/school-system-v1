import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { academicTermsApi } from '../academic-terms';
import { CreateAcademicTermDTO, UpdateAcademicTermDTO } from '@/types/academic-terms';
import { toast } from 'sonner';

export const useAcademicTerms = (academicYearId: string) => {
  return useQuery({
    queryKey: ['academic-terms', academicYearId],
    queryFn: () => academicTermsApi.getByYear(academicYearId),
    enabled: !!academicYearId,
  });
};

export const useCreateAcademicTerm = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateAcademicTermDTO) => academicTermsApi.create(data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['academic-terms', variables.academicYearId] });
      toast.success('Term created successfully');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to create term');
    },
  });
};

export const useUpdateAcademicTerm = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateAcademicTermDTO }) =>
      academicTermsApi.update(id, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['academic-terms', data.academicYearId] });
      toast.success('Term updated successfully');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to update term');
    },
  });
};

export const useDeleteAcademicTerm = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => academicTermsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['academic-terms'] }); // Invalidate all terms queries vaguely or better passing context if possible
       // Note: Since we don't have academicYearId here easily without prop drilling, 
       // invalidating specific keys might need the component to handle invalidation or invalidate all 'academic-terms'.
       // For now, invalidating all 'academic-terms' is safe enough or we can assume the parent re-fetches.
       queryClient.invalidateQueries({ queryKey: ['academic-terms'] });
      toast.success('Term deleted successfully');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to delete term');
    },
  });
};
