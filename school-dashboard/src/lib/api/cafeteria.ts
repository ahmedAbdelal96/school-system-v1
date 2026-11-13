import httpClient from './http-client';
import type {
  CafeteriaDeviceCredentials,
  CafeteriaItemEntity,
  CafeteriaNfcCheckoutDto,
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

  createNfcCheckout: (payload: CafeteriaNfcCheckoutDto, deviceCredentials: CafeteriaDeviceCredentials) =>
    httpClient.post<CafeteriaOrderEntity>(`${BASE_URL}/pos/nfc-checkout`, payload, {
      headers: {
        'x-device-uid': deviceCredentials.deviceUid,
        'x-device-secret': deviceCredentials.deviceSecret,
      },
    }),

  getOrder: (id: string) => httpClient.get<CafeteriaOrderEntity>(`${BASE_URL}/orders/${id}`),

  getOrderItems: (id: string) =>
    httpClient.get<CafeteriaOrderItemEntity[]>(`${BASE_URL}/orders/${id}/items`),
};
