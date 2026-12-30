import httpClient from './http-client';
import type {
  CafeteriaItemEntity,
  CafeteriaPosCheckoutDto,
  CafeteriaPosDeviceRegistration,
  CafeteriaPosDeviceStatus,
  CafeteriaPosStudentOption,
  CafeteriaOrderEntity,
  CafeteriaOrderItemEntity,
  CreateCafeteriaOrderDto,
  QueryCafeteriaItemsDto,
} from '@/types/cafeteria';

const BASE_URL = '/cafeteria';

export const cafeteriaApi = {
  listItems: (params?: QueryCafeteriaItemsDto) =>
    httpClient.get<CafeteriaItemEntity[]>(`${BASE_URL}/items`, { params }),

  getItem: (id: string) => httpClient.get<CafeteriaItemEntity>(`${BASE_URL}/items/${id}`),

  createOrder: (payload: CreateCafeteriaOrderDto) =>
    httpClient.post<CafeteriaOrderEntity>(`${BASE_URL}/orders`, payload),

  getPosDeviceStatus: () =>
    httpClient.get<CafeteriaPosDeviceStatus>(`${BASE_URL}/pos/device`),

  registerPosDevice: (deviceUid: string) =>
    httpClient.post<CafeteriaPosDeviceRegistration>(`${BASE_URL}/pos/device`, { deviceUid }),

  searchPosStudents: (search: string) =>
    httpClient.get<CafeteriaPosStudentOption[]>(`${BASE_URL}/pos/students`, {
      params: { search },
    }),

  createPosCheckout: (payload: CafeteriaPosCheckoutDto) =>
    httpClient.post<CafeteriaOrderEntity>(`${BASE_URL}/pos/checkout`, payload),

  getOrder: (id: string) => httpClient.get<CafeteriaOrderEntity>(`${BASE_URL}/orders/${id}`),

  getOrderItems: (id: string) =>
    httpClient.get<CafeteriaOrderItemEntity[]>(`${BASE_URL}/orders/${id}/items`),
};
