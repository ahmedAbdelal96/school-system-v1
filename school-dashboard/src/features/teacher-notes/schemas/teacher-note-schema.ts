import { z } from 'zod';

export const teacherNoteSchema = z.object({
  studentId: z.string().uuid({ message: 'validation.studentIdInvalid' }),
  teacherId: z.string().uuid({ message: 'validation.teacherIdInvalid' }),
  note: z.string().min(1, { message: 'validation.noteRequired' }),
  isPrivate: z.boolean().optional().default(true),
  date: z.string().optional(),
});

export type TeacherNoteFormValues = z.infer<typeof teacherNoteSchema>;
