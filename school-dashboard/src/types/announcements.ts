export enum AnnouncementType {
  General = 'General',
  Academic = 'Academic',
  Administrative = 'Administrative',
  Emergency = 'Emergency',
  Event = 'Event',
}

export enum AnnouncementStatus {
  Draft = 'Draft',
  Published = 'Published',
  Archived = 'Archived',
}

export enum PriorityLevel {
  Low = 'Low',
  Medium = 'Medium',
  High = 'High',
  Urgent = 'Urgent',
}

export enum NotificationChannel {
  Push = 'Push',
  Email = 'Email',
  SMS = 'SMS',
  InApp = 'InApp',
}

export enum ReactionType {
  Like = 'Like',
  Love = 'Love',
  Celebrate = 'Celebrate',
  Support = 'Support',
  Interesting = 'Interesting',
}

export interface Attachment {
  type: 'Image' | 'Document' | 'Video' | 'Link';
  url: string;
  name?: string;
  alt?: string;
}

export interface TargetAudience {
  roles?: string[];
  classes?: string[];
  students?: string[];
  parents?: string[];
  departments?: string[];
}

export interface NotificationSettings {
  enabled?: boolean;
  channels?: NotificationChannel[];
  sendImmediately?: boolean;
}

export interface AnnouncementEntity {
  id: string;
  schoolId: string;
  title: string;
  titleAr?: string;
  content: string;
  contentAr?: string;
  summary?: string;
  summaryAr?: string;
  type: AnnouncementType;
  status: AnnouncementStatus;
  priority: PriorityLevel;
  audience: TargetAudience;
  publishAt?: string;
  expireAt?: string;
  isPinned: boolean;
  allowComments: boolean;
  requireCommentModeration: boolean;
  allowReactions: boolean;
  attachments?: Attachment[];
  links?: Array<{ title: string; url: string; type?: string }>;
  
  viewCount: number;
  
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  
  // Relations
  author?: {
    id: string;
    fullName: string;
    avatar?: string;
  };
}

export interface CreateAnnouncementDto {
  type: AnnouncementType;
  priority: PriorityLevel;
  title: string;
  titleAr?: string;
  content: string;
  status?: AnnouncementStatus;
  contentAr?: string;
  summary?: string;
  summaryAr?: string;
  targetAudience: TargetAudience;
  notifications?: NotificationSettings;
  attachments?: Attachment[];
  links?: Array<{ title: string; url: string; type?: string }>;
  publishAt?: string;
  expireAt?: string;
  autoArchive?: boolean;
  allowComments?: boolean;
  requireCommentModeration?: boolean;
  allowReactions?: boolean;
  isDraft?: boolean;
}

export interface UpdateAnnouncementDto extends Partial<CreateAnnouncementDto> {}

export interface AnnouncementQueryDto {
  page?: number;
  limit?: number;
  search?: string;
  announcementType?: AnnouncementType;
  announcementStatus?: AnnouncementStatus;
  priority?: PriorityLevel;
  isPinned?: boolean;
  publishedOnly?: boolean;
}

export interface AnnouncementListResponse {
  data: AnnouncementEntity[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}
