/*
  Warnings:

  - You are about to drop the column `date` on the `announcements` table. All the data in the column will be lost.
  - The `audience` column on the `announcements` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `audience` column on the `events` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - Made the column `schoolId` on table `announcements` required. This step will fail if there are existing NULL values in that column.
  - Made the column `createdAt` on table `announcements` required. This step will fail if there are existing NULL values in that column.
  - Made the column `updatedAt` on table `announcements` required. This step will fail if there are existing NULL values in that column.
  - Made the column `timestamp` on table `attendance` required. This step will fail if there are existing NULL values in that column.
  - Made the column `createdAt` on table `attendance` required. This step will fail if there are existing NULL values in that column.
  - Made the column `updatedAt` on table `attendance` required. This step will fail if there are existing NULL values in that column.
  - Made the column `method` on table `attendance` required. This step will fail if there are existing NULL values in that column.
  - Made the column `isDeleted` on table `attendance` required. This step will fail if there are existing NULL values in that column.
  - Made the column `schoolId` on table `events` required. This step will fail if there are existing NULL values in that column.
  - Made the column `startTime` on table `events` required. This step will fail if there are existing NULL values in that column.
  - Made the column `endTime` on table `events` required. This step will fail if there are existing NULL values in that column.
  - Made the column `createdAt` on table `events` required. This step will fail if there are existing NULL values in that column.
  - Made the column `updatedAt` on table `events` required. This step will fail if there are existing NULL values in that column.

*/
-- CreateEnum
CREATE TYPE "AnnouncementType" AS ENUM ('General', 'Academic', 'Emergency', 'Administrative', 'Exam', 'Holiday', 'Sports', 'Cultural', 'FeeRelated', 'Transport');

-- CreateEnum
CREATE TYPE "AnnouncementStatus" AS ENUM ('Draft', 'PendingApproval', 'Approved', 'Rejected', 'Published', 'Archived', 'Expired');

-- CreateEnum
CREATE TYPE "EventType" AS ENUM ('SchoolEvent', 'Meeting', 'Exam', 'SportsDay', 'CulturalDay', 'ParentMeeting', 'Trip', 'Workshop', 'Assembly', 'Holiday', 'Graduation', 'Competition');

-- CreateEnum
CREATE TYPE "EventStatus" AS ENUM ('Draft', 'Confirmed', 'Cancelled', 'Completed', 'Postponed');

-- CreateEnum
CREATE TYPE "CommentStatus" AS ENUM ('Pending', 'Approved', 'Rejected', 'Hidden');

-- CreateEnum
CREATE TYPE "ReactionType" AS ENUM ('Like', 'Love', 'Celebrate', 'Support', 'Insightful');

-- CreateEnum
CREATE TYPE "AttachmentType" AS ENUM ('Image', 'Document', 'Video', 'Audio', 'Link');

-- CreateEnum
CREATE TYPE "RsvpStatus" AS ENUM ('Going', 'Maybe', 'NotGoing', 'Waitlist');

-- DropForeignKey
ALTER TABLE "announcements" DROP CONSTRAINT "announcements_schoolId_fkey";

-- DropForeignKey
ALTER TABLE "events" DROP CONSTRAINT "events_schoolId_fkey";

-- DropIndex
DROP INDEX "idx_announcements_school_date";

-- DropIndex
DROP INDEX "idx_events_school_start";

-- AlterTable
ALTER TABLE "announcements" DROP COLUMN "date",
ADD COLUMN     "allowComments" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "allowReactions" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "announcementStatus" "AnnouncementStatus" NOT NULL DEFAULT 'Draft',
ADD COLUMN     "announcementType" "AnnouncementType" NOT NULL DEFAULT 'General',
ADD COLUMN     "approvedAt" TIMESTAMP(6),
ADD COLUMN     "approvedBy" UUID,
ADD COLUMN     "contentAr" TEXT,
ADD COLUMN     "createdBy" UUID,
ADD COLUMN     "deletedAt" TIMESTAMP(6),
ADD COLUMN     "deletedBy" UUID,
ADD COLUMN     "expireAt" TIMESTAMP(6),
ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isPinned" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "pinnedAt" TIMESTAMP(6),
ADD COLUMN     "priority" "NotificationPriority" NOT NULL DEFAULT 'Medium',
ADD COLUMN     "publishAt" TIMESTAMP(6),
ADD COLUMN     "publishedAt" TIMESTAMP(6),
ADD COLUMN     "publishedBy" UUID,
ADD COLUMN     "rejectedAt" TIMESTAMP(6),
ADD COLUMN     "rejectedBy" UUID,
ADD COLUMN     "rejectionReason" VARCHAR(500),
ADD COLUMN     "requireCommentModeration" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "summary" VARCHAR(500),
ADD COLUMN     "summaryAr" VARCHAR(500),
ADD COLUMN     "viewCount" INTEGER NOT NULL DEFAULT 0,
ALTER COLUMN "schoolId" SET NOT NULL,
DROP COLUMN "audience",
ADD COLUMN     "audience" JSONB,
ALTER COLUMN "createdAt" SET NOT NULL,
ALTER COLUMN "updatedAt" SET NOT NULL,
ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "attendance" ALTER COLUMN "timestamp" SET NOT NULL,
ALTER COLUMN "createdAt" SET NOT NULL,
ALTER COLUMN "updatedAt" SET NOT NULL,
ALTER COLUMN "updatedAt" DROP DEFAULT,
ALTER COLUMN "method" SET NOT NULL,
ALTER COLUMN "isDeleted" SET NOT NULL;

-- AlterTable
ALTER TABLE "busRoutes" ADD COLUMN     "deletedAt" TIMESTAMP(6),
ADD COLUMN     "deletedBy" UUID,
ADD COLUMN     "descriptionAr" TEXT,
ADD COLUMN     "endPoint" VARCHAR(200),
ADD COLUMN     "endPointAr" VARCHAR(200),
ADD COLUMN     "estimatedTime" INTEGER,
ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "startPoint" VARCHAR(200),
ADD COLUMN     "startPointAr" VARCHAR(200);

-- AlterTable
ALTER TABLE "buses" ADD COLUMN     "deletedAt" TIMESTAMP(6),
ADD COLUMN     "deletedBy" UUID,
ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "model" VARCHAR(50),
ADD COLUMN     "plateNumber" VARCHAR(20),
ADD COLUMN     "status" VARCHAR(20) DEFAULT 'Active',
ADD COLUMN     "year" INTEGER;

-- AlterTable
ALTER TABLE "classAttendance" ADD COLUMN     "deletedAt" TIMESTAMP(6),
ADD COLUMN     "deletedBy" UUID,
ADD COLUMN     "deviceId" UUID,
ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "recordedBy" UUID,
ADD COLUMN     "recordingMethod" "RecordingMethod" DEFAULT 'Manual';

-- AlterTable
ALTER TABLE "events" ADD COLUMN     "address" VARCHAR(500),
ADD COLUMN     "allowComments" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "allowPhotos" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "allowReactions" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "allowWaitlist" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "cancellationReason" VARCHAR(500),
ADD COLUMN     "cancelledAt" TIMESTAMP(6),
ADD COLUMN     "cancelledBy" UUID,
ADD COLUMN     "confirmedAt" TIMESTAMP(6),
ADD COLUMN     "confirmedBy" UUID,
ADD COLUMN     "contactEmail" VARCHAR(255),
ADD COLUMN     "contactName" VARCHAR(255),
ADD COLUMN     "contactPhone" VARCHAR(50),
ADD COLUMN     "createdBy" UUID,
ADD COLUMN     "currentAttendees" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "deletedAt" TIMESTAMP(6),
ADD COLUMN     "deletedBy" UUID,
ADD COLUMN     "descriptionAr" TEXT,
ADD COLUMN     "eventStatus" "EventStatus" NOT NULL DEFAULT 'Draft',
ADD COLUMN     "eventType" "EventType" NOT NULL DEFAULT 'SchoolEvent',
ADD COLUMN     "isAllDay" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isRecurring" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "mapsLink" VARCHAR(1000),
ADD COLUMN     "maxAttendees" INTEGER,
ADD COLUMN     "parentEventId" UUID,
ADD COLUMN     "priority" "NotificationPriority" NOT NULL DEFAULT 'Medium',
ADD COLUMN     "recurrenceRule" VARCHAR(255),
ADD COLUMN     "requireCommentModeration" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "requireRsvp" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "room" VARCHAR(100),
ADD COLUMN     "rsvpDeadline" TIMESTAMP(6),
ADD COLUMN     "summary" VARCHAR(500),
ADD COLUMN     "timezone" VARCHAR(50) NOT NULL DEFAULT 'UTC',
ADD COLUMN     "venue" VARCHAR(255),
ADD COLUMN     "venueAr" VARCHAR(255),
ALTER COLUMN "schoolId" SET NOT NULL,
ALTER COLUMN "startTime" SET NOT NULL,
ALTER COLUMN "endTime" SET NOT NULL,
DROP COLUMN "audience",
ADD COLUMN     "audience" JSONB,
ALTER COLUMN "createdAt" SET NOT NULL,
ALTER COLUMN "updatedAt" SET NOT NULL,
ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "studentBusRoutes" ADD COLUMN     "deletedAt" TIMESTAMP(6),
ADD COLUMN     "deletedBy" UUID,
ADD COLUMN     "dropoffPoint" VARCHAR(200),
ADD COLUMN     "dropoffPointAr" VARCHAR(200),
ADD COLUMN     "dropoffTime" VARCHAR(10),
ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "pickupPoint" VARCHAR(200),
ADD COLUMN     "pickupPointAr" VARCHAR(200),
ADD COLUMN     "pickupTime" VARCHAR(10);

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "announcement_comments" (
    "_id" UUID NOT NULL,
    "announcementId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "parentId" UUID,
    "content" TEXT NOT NULL,
    "commentStatus" "CommentStatus" NOT NULL DEFAULT 'Pending',
    "moderatedBy" UUID,
    "moderatedAt" TIMESTAMP(6),
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(6),
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "announcement_comments_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "announcement_reactions" (
    "_id" UUID NOT NULL,
    "announcementId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "reactionType" "ReactionType" NOT NULL,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "announcement_reactions_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "announcement_read_status" (
    "_id" UUID NOT NULL,
    "announcementId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "readAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "announcement_read_status_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "announcement_attachments" (
    "_id" UUID NOT NULL,
    "announcementId" UUID NOT NULL,
    "type" "AttachmentType" NOT NULL,
    "fileName" VARCHAR(255) NOT NULL,
    "fileUrl" VARCHAR(1000) NOT NULL,
    "fileSize" INTEGER,
    "mimeType" VARCHAR(100),
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "announcement_attachments_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "event_comments" (
    "_id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "parentId" UUID,
    "content" TEXT NOT NULL,
    "commentStatus" "CommentStatus" NOT NULL DEFAULT 'Pending',
    "moderatedBy" UUID,
    "moderatedAt" TIMESTAMP(6),
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(6),
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "event_comments_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "event_reactions" (
    "_id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "reactionType" "ReactionType" NOT NULL,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_reactions_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "event_rsvps" (
    "_id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "rsvpStatus" "RsvpStatus" NOT NULL,
    "attendeesCount" INTEGER NOT NULL DEFAULT 1,
    "notes" VARCHAR(500),
    "respondedAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "event_rsvps_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "event_attendees" (
    "_id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "checkedInAt" TIMESTAMP(6),
    "checkedInBy" UUID,
    "notes" VARCHAR(500),
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_attendees_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "event_photos" (
    "_id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "uploadedBy" UUID NOT NULL,
    "fileName" VARCHAR(255) NOT NULL,
    "fileUrl" VARCHAR(1000) NOT NULL,
    "thumbnailUrl" VARCHAR(1000),
    "caption" VARCHAR(500),
    "captionAr" VARCHAR(500),
    "order" INTEGER NOT NULL DEFAULT 0,
    "isApproved" BOOLEAN NOT NULL DEFAULT true,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(6),
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_photos_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "busSupervisors" (
    "_id" UUID NOT NULL,
    "schoolId" UUID,
    "busId" UUID,
    "supervisorId" UUID,
    "role" VARCHAR(50) DEFAULT 'Supervisor',
    "phone" VARCHAR(20),
    "emergencyPhone" VARCHAR(20),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(6),
    "deletedBy" UUID,
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "busSupervisors_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "academicTerms" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "academicYearId" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "nameAr" VARCHAR(100) DEFAULT '',
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "status" VARCHAR(20) DEFAULT 'active',
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(6),
    "deletedBy" UUID,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "academicTerms_pkey" PRIMARY KEY ("_id")
);

-- CreateIndex
CREATE INDEX "idx_ann_comments_announcement" ON "announcement_comments"("announcementId", "commentStatus", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "idx_ann_comments_user" ON "announcement_comments"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "idx_ann_reactions_unique" ON "announcement_reactions"("announcementId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "idx_ann_read_unique" ON "announcement_read_status"("announcementId", "userId");

-- CreateIndex
CREATE INDEX "idx_ann_attachments" ON "announcement_attachments"("announcementId");

-- CreateIndex
CREATE INDEX "idx_event_comments" ON "event_comments"("eventId", "commentStatus", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "idx_event_comments_user" ON "event_comments"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "idx_event_reactions_unique" ON "event_reactions"("eventId", "userId");

-- CreateIndex
CREATE INDEX "idx_event_rsvps_status" ON "event_rsvps"("eventId", "rsvpStatus");

-- CreateIndex
CREATE UNIQUE INDEX "idx_event_rsvps_unique" ON "event_rsvps"("eventId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "idx_event_attendees_unique" ON "event_attendees"("eventId", "userId");

-- CreateIndex
CREATE INDEX "idx_event_photos" ON "event_photos"("eventId", "isApproved", "order");

-- CreateIndex
CREATE INDEX "idx_bus_supervisors_school_bus" ON "busSupervisors"("schoolId", "busId");

-- CreateIndex
CREATE INDEX "idx_bus_supervisors_active" ON "busSupervisors"("isDeleted", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "unique_bus_supervisor" ON "busSupervisors"("busId", "supervisorId");

-- CreateIndex
CREATE INDEX "idx_academic_terms_school" ON "academicTerms"("schoolId");

-- CreateIndex
CREATE INDEX "idx_academic_terms_year" ON "academicTerms"("academicYearId");

-- CreateIndex
CREATE INDEX "idx_academic_terms_dates" ON "academicTerms"("startDate", "endDate");

-- CreateIndex
CREATE INDEX "idx_academic_terms_deleted" ON "academicTerms"("isDeleted");

-- CreateIndex
CREATE INDEX "idx_announcements_school_status" ON "announcements"("schoolId", "announcementStatus", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "idx_announcements_school_type" ON "announcements"("schoolId", "announcementType", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "idx_announcements_pinned" ON "announcements"("schoolId", "isPinned", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "idx_announcements_publish" ON "announcements"("publishAt");

-- CreateIndex
CREATE INDEX "idx_announcements_expire" ON "announcements"("expireAt");

-- CreateIndex
CREATE INDEX "idx_bus_routes_active" ON "busRoutes"("schoolId", "isDeleted");

-- CreateIndex
CREATE INDEX "idx_buses_active" ON "buses"("schoolId", "isDeleted");

-- CreateIndex
CREATE INDEX "idx_class_attendance_soft_delete" ON "classAttendance"("isDeleted", "date");

-- CreateIndex
CREATE INDEX "idx_class_attendance_timetable_active" ON "classAttendance"("timetableId", "isDeleted");

-- CreateIndex
CREATE INDEX "idx_events_school_status" ON "events"("schoolId", "eventStatus", "startTime");

-- CreateIndex
CREATE INDEX "idx_events_school_type" ON "events"("schoolId", "eventType", "startTime");

-- CreateIndex
CREATE INDEX "idx_events_school_dates" ON "events"("schoolId", "startTime", "endTime");

-- CreateIndex
CREATE INDEX "idx_events_parent" ON "events"("parentEventId");

-- CreateIndex
CREATE INDEX "idx_student_bus_routes_active" ON "studentBusRoutes"("isDeleted");

-- AddForeignKey
ALTER TABLE "classAttendance" ADD CONSTRAINT "classAttendance_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "devices"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "classAttendance" ADD CONSTRAINT "classAttendance_recordedBy_fkey" FOREIGN KEY ("recordedBy") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "classAttendance" ADD CONSTRAINT "classAttendance_deletedBy_fkey" FOREIGN KEY ("deletedBy") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_approvedBy_fkey" FOREIGN KEY ("approvedBy") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcement_comments" ADD CONSTRAINT "announcement_comments_announcementId_fkey" FOREIGN KEY ("announcementId") REFERENCES "announcements"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcement_comments" ADD CONSTRAINT "announcement_comments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcement_comments" ADD CONSTRAINT "announcement_comments_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "announcement_comments"("_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcement_reactions" ADD CONSTRAINT "announcement_reactions_announcementId_fkey" FOREIGN KEY ("announcementId") REFERENCES "announcements"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcement_reactions" ADD CONSTRAINT "announcement_reactions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcement_read_status" ADD CONSTRAINT "announcement_read_status_announcementId_fkey" FOREIGN KEY ("announcementId") REFERENCES "announcements"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcement_read_status" ADD CONSTRAINT "announcement_read_status_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcement_attachments" ADD CONSTRAINT "announcement_attachments_announcementId_fkey" FOREIGN KEY ("announcementId") REFERENCES "announcements"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_parentEventId_fkey" FOREIGN KEY ("parentEventId") REFERENCES "events"("_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_comments" ADD CONSTRAINT "event_comments_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_comments" ADD CONSTRAINT "event_comments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_comments" ADD CONSTRAINT "event_comments_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "event_comments"("_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_reactions" ADD CONSTRAINT "event_reactions_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_reactions" ADD CONSTRAINT "event_reactions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_rsvps" ADD CONSTRAINT "event_rsvps_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_rsvps" ADD CONSTRAINT "event_rsvps_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_attendees" ADD CONSTRAINT "event_attendees_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_attendees" ADD CONSTRAINT "event_attendees_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_photos" ADD CONSTRAINT "event_photos_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_photos" ADD CONSTRAINT "event_photos_uploadedBy_fkey" FOREIGN KEY ("uploadedBy") REFERENCES "users"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "busSupervisors" ADD CONSTRAINT "busSupervisors_busId_fkey" FOREIGN KEY ("busId") REFERENCES "buses"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "busSupervisors" ADD CONSTRAINT "busSupervisors_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "busSupervisors" ADD CONSTRAINT "busSupervisors_supervisorId_fkey" FOREIGN KEY ("supervisorId") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "academicTerms" ADD CONSTRAINT "academicTerms_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "academicTerms" ADD CONSTRAINT "academicTerms_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "academicYears"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
