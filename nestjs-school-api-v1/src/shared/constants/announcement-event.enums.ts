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

export enum CommentStatus {
  Pending = 'Pending',
  Approved = 'Approved',
  Rejected = 'Rejected',
}
