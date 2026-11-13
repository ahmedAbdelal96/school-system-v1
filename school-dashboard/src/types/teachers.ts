export enum NotificationChannel {
  SMS = 'sms',
  EMAIL = 'email',
  WHATSAPP = 'whatsapp',
}

export interface PasswordNotificationOptions {
  sendNotification?: boolean;
  channels?: NotificationChannel[];
  language?: 'en' | 'ar';
}

export interface TeacherEntity {
  id: string;
  userId: string;
  schoolId: string;
  isDeleted: boolean;
  deletedAt: string | null;
  deletedBy: string | null;
  createdAt: string;
  updatedAt: string;
  
  // Relations (API returns 'users' and 'schools' as plural)
  users?: {
    id: string;
    fullName: string;
    nameAr?: string | null;
    email: string | null;
    phone?: string | null;
    avatar?: string | null;
    status?: string;
  };

  schools?: {
    id: string;
    name: string;
    nameAr?: string | null;
    logo?: string | null;
  };

  // Placeholders for future relations mentioned by user
  // classes?: ClassEntity[];
  // subjects?: SubjectEntity[];
}

export interface CreateTeacherWithUserDto {
  user: {
    fullName: string;
    nameAr?: string;
    email: string;
    password?: string;
    phone?: string;
    avatar?: string;
  };
  schoolId: string;
  notification?: PasswordNotificationOptions;
}

export interface UpdateTeacherDto {
  // Add specific teacher fields here when available
  // For now, most updates happen via the User entity or generic updates
}

export interface TeacherListResponse {
  success: boolean;
  data: TeacherEntity[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface TeacherQueryDto {
  page?: number;
  limit?: number;
  search?: string;
  status?: 'active' | 'inactive';
  sortBy?: 'fullName' | 'createdAt' | 'updatedAt';
  sortOrder?: 'asc' | 'desc';
  schoolId?: string;
  userId?: string;
}

export interface TeacherWithPasswordResponse {
  teacher: TeacherEntity;
  generatedPassword?: string;
}
