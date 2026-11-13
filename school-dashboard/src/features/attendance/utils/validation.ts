import { z } from 'zod';
import { AttendanceLocationType, AttendanceStatus, RecordingMethod } from '@/types/attendance';

export const checkInSchema = (t: (key: string) => string) =>
  z.object({
    studentId: z
      .string({ required_error: t('validation.studentRequired') })
      .uuid(t('validation.studentIdInvalid')),
    locationType: z.nativeEnum(AttendanceLocationType).optional(),
    locationName: z
      .string()
      .max(200, t('validation.locationNameMax'))
      .optional()
      .or(z.literal('')),
    status: z.nativeEnum(AttendanceStatus).default(AttendanceStatus.Present),
    method: z.nativeEnum(RecordingMethod).default(RecordingMethod.Manual),
    timestamp: z.string().optional().or(z.literal('')),
  });

export type CheckInFormValues = z.infer<ReturnType<typeof checkInSchema>>;
