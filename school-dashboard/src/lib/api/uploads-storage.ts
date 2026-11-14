import httpClient from './http-client';
import type {
  QueryUploadsDto,
  UploadFilePayload,
  UploadListResponse,
  UploadStatsResponse,
} from '@/types/uploads-storage';

const BASE_URL = '/uploads';

export async function openAuthenticatedUpload(id: string, fileName: string, download = false) {
  const previewWindow = download ? null : window.open('', '_blank');

  if (previewWindow) {
    // Preserve the new-tab UX without leaving an opener relationship behind.
    previewWindow.opener = null;
  }

  try {
    const response = await uploadsStorageApi.downloadFile(id);
    const objectUrl = URL.createObjectURL(response.data);

    if (download) {
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } else if (previewWindow) {
      previewWindow.location.href = objectUrl;
    } else {
      window.location.href = objectUrl;
    }

    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
  } catch (error) {
    // Do not leave a blank tab behind when authorization or transport fails.
    previewWindow?.close();
    throw error;
  }
}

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

  downloadFile: (id: string, thumbnail = false) =>
    httpClient.get<Blob>(`${BASE_URL}/${id}/content`, {
      params: thumbnail ? { thumbnail: true } : undefined,
      responseType: 'blob',
    }),

  deleteUpload: (id: string) => httpClient.delete<{ message: string }>(`${BASE_URL}/${id}`),

  hardDeleteUpload: (id: string) => httpClient.delete<{ message: string }>(`${BASE_URL}/${id}/hard`),

  restoreUpload: (id: string) => httpClient.patch<{ message: string }>(`${BASE_URL}/${id}/restore`),
};
