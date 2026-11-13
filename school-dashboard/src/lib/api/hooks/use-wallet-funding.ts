import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import { walletFundingApi } from '../wallet-funding';
import type {
  CreateWalletTopUpIntentDto,
  StudentWalletStatsEntity,
  WalletTopUpIntentEntity,
  WalletTopUpPaymentEntity,
} from '@/types/wallet-funding';

interface MutationToastOptions {
  suppressSuccessToast?: boolean;
  suppressErrorToast?: boolean;
}

export const walletFundingKeys = {
  all: ['wallet-funding'] as const,
  topUpIntents: () => [...walletFundingKeys.all, 'top-up-intents'] as const,
  topUpIntent: (id: string) => [...walletFundingKeys.all, 'top-up-intent', id] as const,
  topUpPayment: (intentId: string) => [...walletFundingKeys.all, 'top-up-payment', intentId] as const,
  studentWalletStats: (studentId: string) => [...walletFundingKeys.all, 'student-wallet-stats', studentId] as const,
};

function useWalletFundingMutation<TVariables>(
  mutationFn: (variables: TVariables) => Promise<unknown>,
  options: MutationToastOptions | undefined,
  successMessageKey: string,
) {
  const queryClient = useQueryClient();
  const t = useTranslations('walletFunding');

  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: walletFundingKeys.all });
      if (!options?.suppressSuccessToast) {
        toast.success(t(successMessageKey));
      }
    },
    onError: (error: unknown) => {
      if (options?.suppressErrorToast) return;
      const message =
        typeof error === 'object' && error !== null && 'response' in error
          ? (error as { response?: { data?: { message?: string } } }).response?.data?.message
          : undefined;
      toast.error(message || t('errors.generic'));
    },
  });
}

export function useTopUpIntents() {
  return useQuery({
    queryKey: walletFundingKeys.topUpIntents(),
    queryFn: () => walletFundingApi.listTopUpIntents().then((response) => response.data),
  });
}

export function useTopUpIntent(id: string) {
  return useQuery({
    queryKey: walletFundingKeys.topUpIntent(id),
    queryFn: () => walletFundingApi.getTopUpIntent(id).then((response) => response.data),
    enabled: Boolean(id),
  });
}

export function useCreateTopUpIntent(options: MutationToastOptions = {}) {
  return useWalletFundingMutation<CreateWalletTopUpIntentDto>(
    (payload) => walletFundingApi.createTopUpIntent(payload).then((response) => response.data),
    options,
    'messages.intentCreated',
  ) as ReturnType<typeof useMutation<WalletTopUpIntentEntity, unknown, CreateWalletTopUpIntentDto>>;
}

export function useCreateTopUpPayment(options: MutationToastOptions = {}) {
  return useWalletFundingMutation<string>(
    (intentId) => walletFundingApi.createTopUpPayment(intentId).then((response) => response.data),
    options,
    'messages.paymentCreated',
  ) as ReturnType<typeof useMutation<WalletTopUpPaymentEntity, unknown, string>>;
}

export function useStudentWalletStats(studentId: string) {
  return useQuery({
    queryKey: walletFundingKeys.studentWalletStats(studentId),
    queryFn: () =>
      walletFundingApi.getStudentWalletStats(studentId).then((response) => response.data.data as StudentWalletStatsEntity),
    enabled: Boolean(studentId),
  });
}

