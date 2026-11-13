import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { transportApi } from '../transport';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import type {
  BusEntity,
  QueryBusesDto,
  QueryRoutesDto,
  RouteEntity,
  TripEntity,
} from '@/types/transport';

type ListMeta = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

type NormalizedListResponse<T> = {
  data: T[];
  meta: ListMeta;
};

function buildFallbackMeta(): ListMeta {
  return {
    total: 0,
    page: 1,
    limit: 100,
    totalPages: 0,
  };
}

function normalizeListResponse<T>(raw: any): NormalizedListResponse<T> {
  const payload = raw?.data ?? raw;
  const fallbackMeta = buildFallbackMeta();

  if (Array.isArray(payload)) {
    return {
      data: payload as T[],
      meta: {
        ...fallbackMeta,
        total: payload.length,
        totalPages: Math.ceil(payload.length / fallbackMeta.limit) || 1,
      },
    };
  }

  if (Array.isArray(payload?.data)) {
    if (
      typeof payload.page === 'number' &&
      typeof payload.limit === 'number' &&
      typeof payload.totalItems === 'number'
    ) {
      return {
        data: payload.data as T[],
        meta: {
          total: payload.totalItems,
          page: payload.page,
          limit: payload.limit,
          totalPages:
            typeof payload.totalPages === 'number'
              ? payload.totalPages
              : Math.ceil(payload.totalItems / payload.limit) || 1,
        },
      };
    }
    return {
      data: payload.data as T[],
      meta: payload.meta ?? fallbackMeta,
    };
  }

  if (Array.isArray(payload?.items)) {
    return {
      data: payload.items as T[],
      meta: payload.pagination ?? payload.meta ?? fallbackMeta,
    };
  }

  return {
    data: [],
    meta: fallbackMeta,
  };
}

export const transportKeys = {
  all: ['transport'] as const,
  buses: () => [...transportKeys.all, 'buses'] as const,
  busesList: (params: QueryBusesDto = {}) =>
    [...transportKeys.buses(), params] as const,
  bus: (id: string) => [...transportKeys.buses(), id] as const,
  routes: () => [...transportKeys.all, 'routes'] as const,
  routesList: (params: QueryRoutesDto = {}) =>
    [...transportKeys.routes(), params] as const,
  route: (id: string) => [...transportKeys.routes(), id] as const,
  trips: () => [...transportKeys.all, 'trips'] as const,
  trip: (id: string) => [...transportKeys.trips(), id] as const,
  activeTrips: () => [...transportKeys.trips(), 'active'] as const,
};

// ============================================================================
// BUS HOOKS
// ============================================================================

export function useBusList(params?: QueryBusesDto) {
  return useQuery({
    queryKey: transportKeys.busesList(params),
    queryFn: async () => normalizeListResponse<BusEntity>(await transportApi.getAllBuses(params)),
  });
}

export function useBus(id: string) {
  return useQuery({
    queryKey: transportKeys.bus(id),
    queryFn: () => transportApi.getBusById(id),
    enabled: !!id,
  });
}

export function useCreateBus() {
  const queryClient = useQueryClient();
  const t = useTranslations('transport');

  return useMutation({
    mutationFn: transportApi.createBus,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: transportKeys.buses() });
      toast.success(t('messages.createBusSuccess'));
    },
    onError: () => toast.error(t('messages.error')),
  });
}

export function useUpdateBus() {
  const queryClient = useQueryClient();
  const t = useTranslations('transport');

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => transportApi.updateBus(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: transportKeys.buses() });
      queryClient.invalidateQueries({ queryKey: transportKeys.bus(variables.id) });
      toast.success(t('messages.updateBusSuccess'));
    },
    onError: () => toast.error(t('messages.error')),
  });
}

export function useDeleteBus() {
  const queryClient = useQueryClient();
  const t = useTranslations('transport');

  return useMutation({
    mutationFn: transportApi.deleteBus,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: transportKeys.buses() });
      toast.success(t('messages.deleteBusSuccess'));
    },
    onError: () => toast.error(t('messages.error')),
  });
}

// ============================================================================
// ROUTE HOOKS
// ============================================================================

export function useRouteList(params?: QueryRoutesDto) {
  return useQuery({
    queryKey: transportKeys.routesList(params),
    queryFn: async () => normalizeListResponse<RouteEntity>(await transportApi.getAllRoutes(params)),
  });
}

export function useRoute(id: string) {
  return useQuery({
    queryKey: transportKeys.route(id),
    queryFn: () => transportApi.getRouteById(id),
    enabled: !!id,
  });
}

export function useCreateRoute() {
  const queryClient = useQueryClient();
  const t = useTranslations('transport');

  return useMutation({
    mutationFn: transportApi.createRoute,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: transportKeys.routes() });
      toast.success(t('messages.createRouteSuccess'));
    },
    onError: () => toast.error(t('messages.error')),
  });
}

export function useUpdateRoute() {
  const queryClient = useQueryClient();
  const t = useTranslations('transport');

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => transportApi.updateRoute(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: transportKeys.routes() });
      queryClient.invalidateQueries({ queryKey: transportKeys.route(variables.id) });
      toast.success(t('messages.updateRouteSuccess'));
    },
    onError: () => toast.error(t('messages.error')),
  });
}

export function useDeleteRoute() {
  const queryClient = useQueryClient();
  const t = useTranslations('transport');

  return useMutation({
    mutationFn: transportApi.deleteRoute,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: transportKeys.routes() });
      toast.success(t('messages.deleteRouteSuccess'));
    },
    onError: () => toast.error(t('messages.error')),
  });
}

// ============================================================================
// TRIP HOOKS
// ============================================================================

export function useActiveTrips() {
  return useQuery({
    queryKey: transportKeys.activeTrips(),
    queryFn: async () =>
      normalizeListResponse<TripEntity>(await transportApi.getActiveTrips()),
    refetchInterval: 30000, // Poll every 30s as backup to WebSockets
  });
}

export function useTrip(id: string) {
  const queryClient = useQueryClient();

  return useQuery({
    queryKey: transportKeys.trip(id),
    // Backend does not expose GET /transport/trips/:id.
    // Resolve trip from active trips endpoint to avoid 404s.
    queryFn: async () => {
      const cached = queryClient.getQueryData<any>(transportKeys.trip(id));
      const cachedTrip = cached?.data ?? cached;
      if (cachedTrip?.id === id) {
        return { data: cachedTrip as TripEntity };
      }

      const trips = normalizeListResponse<TripEntity>(
        await transportApi.getActiveTrips(),
      ).data;
      const trip = trips.find((item) => item.id === id) || null;
      return { data: trip };
    },
    enabled: !!id,
    refetchInterval: 30000,
  });
}

export function useStartTrip() {
  const queryClient = useQueryClient();
  const t = useTranslations('transport');

  return useMutation({
    mutationFn: ({ routeId, busId }: { routeId: string; busId: string }) => 
      transportApi.startTrip(routeId, busId),
    onSuccess: (response: any) => {
      const trip = (response?.data ?? response) as TripEntity | undefined;
      if (trip?.id) {
        queryClient.setQueryData(transportKeys.trip(trip.id), { data: trip });

        queryClient.setQueryData(
          transportKeys.activeTrips(),
          (previous: any) => {
            const normalized = normalizeListResponse<TripEntity>(previous);
            const filtered = normalized.data.filter((item) => item.id !== trip.id);
            return {
              data: [trip, ...filtered],
              meta: {
                ...normalized.meta,
                total: Math.max(normalized.meta.total, filtered.length + 1),
              },
            };
          },
        );
      }

      queryClient.invalidateQueries({ queryKey: transportKeys.activeTrips() });
      toast.success(t('messages.tripStarted'));
    },
    onError: () => toast.error(t('messages.error')),
  });
}
