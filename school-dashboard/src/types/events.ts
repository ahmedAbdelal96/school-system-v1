export { PriorityLevel, NotificationChannel, ReactionType } from './announcements';
export type { TargetAudience, Attachment } from './announcements';
import { PriorityLevel, NotificationChannel, ReactionType } from './announcements';
import type { Attachment, TargetAudience } from './announcements';

export enum EventType {
  SchoolEvent = 'SchoolEvent',
  Sports = 'Sports',
  Cultural = 'Cultural',
  Educational = 'Educational',
  ParentMeeting = 'ParentMeeting',
  Exam = 'Exam',
  Holiday = 'Holiday',
}

export enum EventStatus {
  Planned = 'Planned',
  Confirmed = 'Confirmed',
  Cancelled = 'Cancelled',
  Completed = 'Completed',
}

export enum RecurrenceType {
  None = 'None',
  Daily = 'Daily',
  Weekly = 'Weekly',
  Monthly = 'Monthly',
  Yearly = 'Yearly',
}

export enum RsvpStatus {
  Pending = 'Pending',
  Accepted = 'Accepted',
  Declined = 'Declined',
  Maybe = 'Maybe',
}

export interface EventSchedule {
  startDate: string;
  endDate: string;
  timezone?: string;
}

export interface EventLocation {
  venue?: string;
  room?: string;
  address?: string;
  mapsLink?: string;
}

export interface RecurrenceSettings {
  type: RecurrenceType;
  interval?: number;
  daysOfWeek?: string[];
  dayOfMonth?: number;
  endDate?: string;
}

export interface EventNotificationSettings {
  enabled?: boolean;
  channels?: NotificationChannel[];
  reminderBefore?: number; // Hours
}

export interface EventEntity {
  id: string;
  schoolId: string;
  title: string;
  titleAr?: string;
  description: string;
  descriptionAr?: string;
  summary?: string;
  type: EventType;
  status: EventStatus;
  priority: PriorityLevel;
  
  startTime: string;
  endTime: string;
  timezone: string;
  isAllDay: boolean;
  
  venue?: string;
  room?: string;
  address?: string;
  mapsLink?: string;
  
  audience: TargetAudience;
  
  requireRsvp: boolean;
  rsvpDeadline?: string;
  maxAttendees?: number;
  currentAttendees: number;
  
  allowComments: boolean;
  requireCommentModeration: boolean;
  allowReactions: boolean;
  allowPhotos: boolean;
  
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  
  // Relations
  organizer?: {
    id: string;
    fullName: string;
    avatar?: string;
  };
  attachments?: Attachment[];
}

export interface CreateEventDto {
  type: EventType;
  priority: PriorityLevel;
  title: string;
  titleAr?: string;
  description: string;
  descriptionAr?: string;
  summary?: string;
  schedule: EventSchedule;
  location?: EventLocation;
  recurrence?: RecurrenceSettings;
  targetAudience: TargetAudience;
  maxAttendees?: number;
  requireRsvp?: boolean;
  rsvpDeadline?: string;
  notifications?: EventNotificationSettings;
  attachments?: Attachment[];
  links?: Array<{ title: string; url: string; type?: string }>;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  allowComments?: boolean;
  requireCommentModeration?: boolean;
  allowReactions?: boolean;
  isDraft?: boolean;
}

export interface UpdateEventDto extends Partial<CreateEventDto> {}

export interface EventQueryDto {
  page?: number;
  limit?: number;
  search?: string;
  eventType?: EventType;
  eventStatus?: EventStatus;
  priority?: PriorityLevel;
  startDate?: string;
  endDate?: string;
}

export interface EventListResponse {
  data: EventEntity[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface RsvpDto {
  status: RsvpStatus;
  attendeesCount?: number;
  notes?: string;
}
