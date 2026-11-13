/**
 * Library React Query Hooks
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import { libraryApi } from '@/lib/api/library';
import type {
  QueryBooksDto,
  QueryBorrowRecordsDto,
  CreateBookDto,
  UpdateBookDto,
  BorrowBookDto,
  ReturnBookDto,
  RenewBookDto,
} from '@/types/library';

// ─── Query Key Factory ─────────────────────────────────────────────────────

export const libraryKeys = {
  all: ['library'] as const,
  books: () => [...libraryKeys.all, 'books'] as const,
  bookList: (params?: QueryBooksDto) => [...libraryKeys.books(), 'list', params] as const,
  bookDetail: (id: string) => [...libraryKeys.books(), 'detail', id] as const,
  borrowings: () => [...libraryKeys.all, 'borrowings'] as const,
  borrowingList: (params?: QueryBorrowRecordsDto) => [...libraryKeys.borrowings(), 'list', params] as const,
  myBorrowings: () => [...libraryKeys.all, 'my-borrowings'] as const,
  studentBorrowings: (studentId: string) => [...libraryKeys.all, 'student', studentId] as const,
  stats: () => [...libraryKeys.all, 'stats'] as const,
  overdue: () => [...libraryKeys.all, 'overdue'] as const,
  topBooks: () => [...libraryKeys.all, 'top-books'] as const,
  monthlyTrend: (year?: number) => [...libraryKeys.all, 'monthly-trend', year] as const,
};

// ─── Books ─────────────────────────────────────────────────────────────────

export function useBookList(params?: QueryBooksDto) {
  return useQuery({
    queryKey: libraryKeys.bookList(params),
    queryFn: () => libraryApi.getBooks({ ...params, includeBorrowCount: true }),
  });
}

export function useBook(id: string) {
  return useQuery({
    queryKey: libraryKeys.bookDetail(id),
    queryFn: () => libraryApi.getBook(id),
    enabled: !!id,
  });
}

// ─── Borrowings ────────────────────────────────────────────────────────────

export function useBorrowingList(params?: QueryBorrowRecordsDto) {
  return useQuery({
    queryKey: libraryKeys.borrowingList(params),
    queryFn: () => libraryApi.getBorrowings(params),
  });
}

export function useMyBorrowings() {
  return useQuery({
    queryKey: libraryKeys.myBorrowings(),
    queryFn: libraryApi.getMyBorrowings,
  });
}

export function useStudentBorrowings(studentId: string) {
  return useQuery({
    queryKey: libraryKeys.studentBorrowings(studentId),
    queryFn: () => libraryApi.getStudentBorrowings(studentId),
    enabled: !!studentId,
  });
}

// ─── Stats & Reports ───────────────────────────────────────────────────────

export function useLibraryStats() {
  return useQuery({
    queryKey: libraryKeys.stats(),
    queryFn: libraryApi.getStats,
    staleTime: 5 * 60 * 1000,
  });
}

export function useOverdueBooks() {
  return useQuery({
    queryKey: libraryKeys.overdue(),
    queryFn: libraryApi.getOverdue,
    staleTime: 60 * 1000,
  });
}

export function useTopBooks(limit = 10) {
  return useQuery({
    queryKey: libraryKeys.topBooks(),
    queryFn: () => libraryApi.getTopBooks(limit),
    staleTime: 10 * 60 * 1000,
  });
}

export function useMonthlyTrend(year?: number) {
  return useQuery({
    queryKey: libraryKeys.monthlyTrend(year),
    queryFn: () => libraryApi.getMonthlyTrend(year),
    staleTime: 10 * 60 * 1000,
  });
}

// ─── Mutations — Books ─────────────────────────────────────────────────────

export function useCreateBook() {
  const qc = useQueryClient();
  const t = useTranslations('library');
  return useMutation({
    mutationFn: (data: CreateBookDto) => libraryApi.createBook(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: libraryKeys.books() });
      qc.invalidateQueries({ queryKey: libraryKeys.stats() });
      toast.success(t('success.bookCreated'));
    },
    onError: () => toast.error(t('errors.saveFailed')),
  });
}

export function useUpdateBook(id: string) {
  const qc = useQueryClient();
  const t = useTranslations('library');
  return useMutation({
    mutationFn: (data: UpdateBookDto) => libraryApi.updateBook(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: libraryKeys.books() });
      qc.invalidateQueries({ queryKey: libraryKeys.bookDetail(id) });
      toast.success(t('success.bookUpdated'));
    },
    onError: () => toast.error(t('errors.saveFailed')),
  });
}

export function useUpdateBookStatus(id: string) {
  const qc = useQueryClient();
  const t = useTranslations('library');
  return useMutation({
    mutationFn: (available: boolean) => libraryApi.updateBookStatus(id, available),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: libraryKeys.books() });
      qc.invalidateQueries({ queryKey: libraryKeys.stats() });
      toast.success(t('success.statusUpdated'));
    },
    onError: () => toast.error(t('errors.saveFailed')),
  });
}

export function useDeleteBook() {
  const qc = useQueryClient();
  const t = useTranslations('library');
  return useMutation({
    mutationFn: (id: string) => libraryApi.deleteBook(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: libraryKeys.books() });
      qc.invalidateQueries({ queryKey: libraryKeys.stats() });
      toast.success(t('success.bookDeleted'));
    },
    onError: () => toast.error(t('errors.deleteFailed')),
  });
}

// ─── Mutations — Borrowing ─────────────────────────────────────────────────

export function useBorrowBook() {
  const qc = useQueryClient();
  const t = useTranslations('library');
  return useMutation({
    mutationFn: (data: BorrowBookDto) => libraryApi.borrowBook(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: libraryKeys.borrowings() });
      qc.invalidateQueries({ queryKey: libraryKeys.books() });
      qc.invalidateQueries({ queryKey: libraryKeys.stats() });
      toast.success(t('success.borrowed'));
    },
    onError: () => toast.error(t('errors.borrowFailed')),
  });
}

export function useReturnBook() {
  const qc = useQueryClient();
  const t = useTranslations('library');
  return useMutation({
    mutationFn: ({ recordId, data }: { recordId: string; data?: ReturnBookDto }) =>
      libraryApi.returnBook(recordId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: libraryKeys.borrowings() });
      qc.invalidateQueries({ queryKey: libraryKeys.books() });
      qc.invalidateQueries({ queryKey: libraryKeys.overdue() });
      qc.invalidateQueries({ queryKey: libraryKeys.stats() });
      toast.success(t('success.returned'));
    },
    onError: () => toast.error(t('errors.returnFailed')),
  });
}

export function useRenewBook() {
  const qc = useQueryClient();
  const t = useTranslations('library');
  return useMutation({
    mutationFn: ({ recordId, data }: { recordId: string; data?: RenewBookDto }) =>
      libraryApi.renewBook(recordId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: libraryKeys.borrowings() });
      qc.invalidateQueries({ queryKey: libraryKeys.overdue() });
      toast.success(t('success.renewed'));
    },
    onError: () => toast.error(t('errors.renewFailed')),
  });
}

export function useSyncOverdue() {
  const qc = useQueryClient();
  const t = useTranslations('library');
  return useMutation({
    mutationFn: libraryApi.syncOverdue,
    onSuccess: (data: any) => {
      qc.invalidateQueries({ queryKey: libraryKeys.borrowings() });
      qc.invalidateQueries({ queryKey: libraryKeys.overdue() });
      qc.invalidateQueries({ queryKey: libraryKeys.stats() });
      const updatedCount = data?.data?.updated ?? data?.updated ?? 0;
      toast.success(t('success.syncOverdue', { count: updatedCount }));
    },
    onError: () => toast.error(t('errors.syncFailed')),
  });
}
