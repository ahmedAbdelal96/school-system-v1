import { apiClient } from '../api-client';
import { API_ENDPOINTS } from './config';

export const academicApi = {
  // ==================== Grade Levels ====================
  getGradeLevels: (params?: any) => {
    return apiClient.get(API_ENDPOINTS.academic.gradeLevels.list, { params });
  },

  getGradeLevel: (id: string) => {
    return apiClient.get(API_ENDPOINTS.academic.gradeLevels.get(id));
  },

  // ==================== Classes ====================
  getClasses: (params?: any) => {
    return apiClient.get(API_ENDPOINTS.academic.classes.list, { params });
  },

  getClass: (id: string) => {
    return apiClient.get(API_ENDPOINTS.academic.classes.get(id));
  },

  getClassesByGrade: (gradeLevelId: string) => {
    return apiClient.get(API_ENDPOINTS.academic.classes.findByGradeLevel(gradeLevelId));
  }
};
