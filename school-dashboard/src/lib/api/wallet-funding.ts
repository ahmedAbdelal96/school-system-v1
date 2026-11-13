import httpClient from './http-client';
import type {
  CreateWalletTopUpIntentDto,
  StudentWalletStatsResponse,
  WalletTopUpIntentEntity,
  WalletTopUpPaymentEntity,
} from '@/types/wallet-funding';

const BASE_URL = '/wallet';
const STUDENTS_BASE_URL = '/students';

export const walletFundingApi = {
  createTopUpIntent: (payload: CreateWalletTopUpIntentDto) =>
    httpClient.post<WalletTopUpIntentEntity>(`${BASE_URL}/top-up-intents`, payload),

  listTopUpIntents: () =>
    httpClient.get<WalletTopUpIntentEntity[]>(`${BASE_URL}/top-up-intents`),

  getTopUpIntent: (id: string) =>
    httpClient.get<WalletTopUpIntentEntity>(`${BASE_URL}/top-up-intents/${id}`),

  createTopUpPayment: (intentId: string) =>
    httpClient.post<WalletTopUpPaymentEntity>(`${BASE_URL}/top-up-intents/${intentId}/create-payment`),

  getStudentWalletStats: (studentId: string) =>
    httpClient.get<StudentWalletStatsResponse>(`${STUDENTS_BASE_URL}/${studentId}/stats`),
};

