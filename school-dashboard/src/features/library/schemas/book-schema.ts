import { z } from 'zod';

export const bookSchema = z.object({
  title: z.string().min(1, 'validation.titleRequired').max(255),
  titleAr: z.string().max(255).optional(),
  author: z.string().max(100).optional(),
  authorAr: z.string().max(100).optional(),
  isbn: z.string().min(1, 'validation.isbnRequired').max(50),
  available: z.boolean().optional().default(true),
});

export const borrowSchema = z.object({
  bookId: z.string().uuid('validation.bookIdInvalid'),
  studentId: z.string().uuid('validation.studentIdInvalid').optional().or(z.literal('')),
  borrowDate: z.string().optional(),
  expectedReturnDate: z.string().optional(),
});

export type BookFormValues = z.infer<typeof bookSchema>;
export type BorrowFormValues = z.infer<typeof borrowSchema>;
