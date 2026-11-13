import { Module } from '@nestjs/common';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LoggerModule } from '../../../logger/logger.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { CountersModule } from '../../platform/counters/counters.module';

// Controllers
import { AnnouncementController, EventController, SmsController } from './controllers';

// Repositories
import {
  AnnouncementRepository,
  EventRepository,
  AnnouncementCommentRepository,
  AnnouncementReactionRepository,
  AnnouncementReadStatusRepository,
  EventCommentRepository,
  EventReactionRepository,
  EventRsvpRepository,
  EventAttendeeRepository,
  EventPhotoRepository,
} from './repositories';

// Services
import {
  AnnouncementValidationService,
  EventValidationService,
  AnnouncementService,
  AnnouncementQueryService,
  AnnouncementWorkflowService,
  EventService,
  EventQueryService,
  EventRsvpService,
  EventPhotoService,
  InteractionService,
  SmsNotificationService,
} from './services';

// Keep old service for backward compatibility during transition
import { AnnouncementsEventsService } from './announcements-events.service';
import { AnnouncementsEventsController } from './announcements-events.controller';

// All repositories
const repositories = [
  AnnouncementRepository,
  EventRepository,
  AnnouncementCommentRepository,
  AnnouncementReactionRepository,
  AnnouncementReadStatusRepository,
  EventCommentRepository,
  EventReactionRepository,
  EventRsvpRepository,
  EventAttendeeRepository,
  EventPhotoRepository,
];

// All services
const services = [
  // Validation Services
  AnnouncementValidationService,
  EventValidationService,
  // Announcement Services
  AnnouncementService,
  AnnouncementQueryService,
  AnnouncementWorkflowService,
  // Event Services
  EventService,
  EventQueryService,
  EventRsvpService,
  EventPhotoService,
  // Shared Services
  InteractionService,
  SmsNotificationService,
  // Legacy service (for backward compatibility)
  AnnouncementsEventsService,
];

@Module({
  imports: [PrismaModule, LoggerModule, NotificationsModule, CountersModule],
  controllers: [
    // New controllers
    AnnouncementController,
    EventController,
    SmsController,
    // Legacy controller (for backward compatibility)
    AnnouncementsEventsController,
  ],
  providers: [...repositories, ...services],
  exports: [
    // Export new services
    AnnouncementService,
    AnnouncementQueryService,
    AnnouncementWorkflowService,
    EventService,
    EventQueryService,
    EventRsvpService,
    EventPhotoService,
    InteractionService,
    SmsNotificationService,
    // Export legacy service
    AnnouncementsEventsService,
  ],
})
export class AnnouncementsEventsModule {}
