import { z } from 'zod';

// Matches CreateMedicalRecordDto / UpdateMedicalRecordDto constraints
export const medicalRecordSchema = z.object({
  studentId: z.string().uuid({ message: 'validation.studentIdInvalid' }).optional(),
  diagnosis: z.string().min(1, { message: 'validation.diagnosisRequired' }),
  treatment: z.string().optional(),
  doctorName: z.string().optional(),
  doctorNameAr: z.string().optional(),
  // ISO date string — optional, backend defaults to today
  date: z.string().optional(),
});

export type MedicalRecordFormValues = z.infer<typeof medicalRecordSchema>;
