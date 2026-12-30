import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import { cafeteriaApi } from '../cafeteria';
import type {
  CafeteriaItemEntity,
  CafeteriaPosCheckoutMutationVariables,
  CafeteriaOrderEntity,
  CafeteriaOrderItemEntity,
  CreateCafeteriaOrderDto,
  QueryCafeteriaItemsDto,
} from '@/types/cafeteria';

interface MutationToastOptions {
  suppressSuccessToast?: boolean;
  suppressErrorToast?: boolean;
}

export const cafeteriaKeys = {
  all: ['cafeteria'] as const,
  items: (filters?: QueryCafeteriaItemsDto) => [...cafeteriaKeys.all, 'items', filters || {}] as const,
  item: (id: string) => [...cafeteriaKeys.all, 'item', id] as const,
  orders: () => [...cafeteriaKeys.all, 'orders'] as const,
  order: (id: string) => [...cafeteriaKeys.all, 'order', id] as const,
  orderItems: (id: string) => [...cafeteriaKeys.all, 'order-items', id] as const,
  posDevice: () => [...cafeteriaKeys.all, 'pos-device'] as const,
};

function useCafeteriaMutation<TVariables>(
  mutationFn: (variables: TVariables) => Promise<unknown>,
  options: MutationToastOptions | undefined,
  successMessageKey: string,
) {
  const queryClient = useQueryClient();
  const t = useTranslations('cafeteria');

  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: cafeteriaKeys.all });
      if (!options?.suppressSuccessToast) {
        toast.success(t(successMessageKey));
      }
    },
    onError: (error: unknown) => {
      const message =
        typeof error === 'object' && error !== null && 'response' in error
          ? (error as { response?: { data?: { message?: string } } }).response?.data?.message
          : undefined;
      if (!options?.suppressErrorToast) {
        toast.error(message || t('messages.error'));
      }
    },
  });
}

export function useCafeteriaItems(params?: QueryCafeteriaItemsDto) {
  return useQuery({
    queryKey: cafeteriaKeys.items(params),
    queryFn: () => cafeteriaApi.listItems(params).then((res) => res.data),
  });
}

export function useCafeteriaItem(id: string) {
  return useQuery({
    queryKey: cafeteriaKeys.item(id),
    queryFn: () => cafeteriaApi.getItem(id).then((res) => res.data),
    enabled: Boolean(id),
  });
}

export function useCafeteriaOrder(id: string) {
  return useQuery({
    queryKey: cafeteriaKeys.order(id),
    queryFn: () => cafeteriaApi.getOrder(id).then((res) => res.data),
    enabled: Boolean(id),
  });
}

export function useCafeteriaOrderItems(id: string) {
  return useQuery({
    queryKey: cafeteriaKeys.orderItems(id),
    queryFn: () => cafeteriaApi.getOrderItems(id).then((res) => res.data),
    enabled: Boolean(id),
  });
}

export function usePosDeviceStatus() {
  return useQuery({
    queryKey: cafeteriaKeys.posDevice(),
    queryFn: () => cafeteriaApi.getPosDeviceStatus().then((res) => res.data),
  });
}

export function useRegisterPosDevice(options: MutationToastOptions = {}) {
  return useCafeteriaMutation<{ deviceUid: string }>(
    ({ deviceUid }) =>
      cafeteriaApi.registerPosDevice(deviceUid).then((response) => response.data),
    options,
    'device.registered',
  );
}

export function useCreatePosCheckout(options: MutationToastOptions = {}) {
  return useCafeteriaMutation<CafeteriaPosCheckoutMutationVariables>(
    ({ payload }) =>
      cafeteriaApi.createPosCheckout(payload).then((response) => response.data),
    options,
    'messages.checkoutSuccess',
  ) as ReturnType<
    typeof useMutation<CafeteriaOrderEntity, unknown, CafeteriaPosCheckoutMutationVariables>
  >;
}

export function useCreateCafeteriaOrder(options: MutationToastOptions = {}) {
  return useCafeteriaMutation<{ payload: CreateCafeteriaOrderDto }>(
    ({ payload }) => cafeteriaApi.createOrder(payload).then((response) => response.data),
    options,
    'messages.checkoutSuccess',
  ) as ReturnType<typeof useMutation<CafeteriaOrderEntity, unknown, { payload: CreateCafeteriaOrderDto }>>;
}
