import httpClient from './http-client';
import type {
  QueryUploadsDto,
  UploadFilePayload,
  UploadListResponse,
  UploadStatsResponse,
} from '@/types/uploads-storage';

const BASE_URL = '/uploads';

export const uploadsStorageApi = {
  uploadFile: (payload: UploadFilePayload) => {
    const formData = new FormData();
    formData.append('file', payload.file);
    formData.append('category', payload.category);

    if (payload.accessLevel) formData.append('accessLevel', payload.accessLevel);
    if (payload.relatedEntity) formData.append('relatedEntity', payload.relatedEntity);
    if (payload.relatedEntityId) formData.append('relatedEntityId', payload.relatedEntityId);
    if (typeof payload.generateThumbnail === 'boolean') {
      formData.append('generateThumbnail', String(payload.generateThumbnail));
    }
    if (typeof payload.compress === 'boolean') {
      formData.append('compress', String(payload.compress));
    }

    return httpClient.post(BASE_URL, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },

  getUploads: (params?: QueryUploadsDto) => httpClient.get<UploadListResponse>(BASE_URL, { params }),

  getStats: () => httpClient.get<UploadStatsResponse>(`${BASE_URL}/stats/overview`),

  deleteUpload: (id: string) => httpClient.delete<{ message: string }>(`${BASE_URL}/${id}`),

  hardDeleteUpload: (id: string) => httpClient.delete<{ message: string }>(`${BASE_URL}/${id}/hard`),

  restoreUpload: (id: string) => httpClient.patch<{ message: string }>(`${BASE_URL}/${id}/restore`),
};
