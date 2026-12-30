-- Phase 2 (قلب الأكاديمي): timetable grid editor (محرر الجدول الشبكي).
--
-- Day structures (هيكل اليوم: working days + ordered periods/breaks,
-- optionally per stage), bookable rooms (قاعات), and versioned section
-- timetables (draft -> approved -> published -> archived). A published
-- version is immutable; editing copies it into a new draft. Publishing
-- materializes entries into the live "timetables" rows through the new
-- versionEntryId link and archives superseded live rows instead of
-- deleting them, so recorded attendance/substitutions are never broken.
--
-- Partial unique indexes (Prisma cannot express them):
--   * at most one PUBLISHED version per (school, section, year, term)
--     and per (school, section, year) when termId IS NULL;
--   * versionNumber unique per scope, same null-term split.

-- CreateTable: day structures
CREATE TABLE "timetableDayStructures" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "stage" "StageType",
    "workingDays" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "timetableDayStructures_pkey" PRIMARY KEY ("_id")
);

CREATE INDEX "idx_tt_day_structures_school_stage"
    ON "timetableDayStructures"("schoolId", "stage");

ALTER TABLE "timetableDayStructures" ADD CONSTRAINT "timetableDayStructures_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- CreateTable: day periods (حصص وفسح)
CREATE TABLE "timetableDayPeriods" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "dayStructureId" UUID NOT NULL,
    "order" INTEGER NOT NULL,
    "label" VARCHAR(100),
    "startTime" VARCHAR(5) NOT NULL,
    "endTime" VARCHAR(5) NOT NULL,
    "isBreak" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "timetableDayPeriods_pkey" PRIMARY KEY ("_id"),
    CONSTRAINT "chk_tt_day_period_order" CHECK ("order" >= 1),
    CONSTRAINT "chk_tt_day_period_time_format" CHECK (
        "startTime" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
        AND "endTime" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
        AND "startTime" < "endTime"
    )
);

CREATE UNIQUE INDEX "uq_tt_day_period_structure_order"
    ON "timetableDayPeriods"("dayStructureId", "order");

CREATE INDEX "idx_tt_day_periods_school_structure"
    ON "timetableDayPeriods"("schoolId", "dayStructureId");

ALTER TABLE "timetableDayPeriods" ADD CONSTRAINT "timetableDayPeriods_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "timetableDayPeriods" ADD CONSTRAINT "timetableDayPeriods_dayStructureId_fkey"
    FOREIGN KEY ("dayStructureId") REFERENCES "timetableDayStructures"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- CreateTable: rooms (قاعات)
CREATE TABLE "timetableRooms" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "nameAr" VARCHAR(100) DEFAULT '',
    "capacity" INTEGER,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(6),
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "timetableRooms_pkey" PRIMARY KEY ("_id"),
    CONSTRAINT "chk_tt_room_capacity" CHECK ("capacity" IS NULL OR "capacity" > 0)
);

CREATE UNIQUE INDEX "uq_tt_rooms_school_name"
    ON "timetableRooms"("schoolId", "name");

CREATE INDEX "idx_tt_rooms_school_active"
    ON "timetableRooms"("schoolId", "isDeleted");

ALTER TABLE "timetableRooms" ADD CONSTRAINT "timetableRooms_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- CreateTable: timetable versions (نسخ الجدول)
CREATE TABLE "timetableVersions" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "classId" UUID NOT NULL,
    "academicYearId" UUID NOT NULL,
    "termId" UUID,
    "dayStructureId" UUID NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'draft',
    "versionNumber" INTEGER NOT NULL,
    "basedOnVersionId" UUID,
    "createdBy" UUID,
    "approvedBy" UUID,
    "approvedAt" TIMESTAMP(6),
    "publishedBy" UUID,
    "publishedAt" TIMESTAMP(6),
    "supersededAt" TIMESTAMP(6),
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "timetableVersions_pkey" PRIMARY KEY ("_id"),
    CONSTRAINT "chk_tt_version_status" CHECK (
        "status" IN ('draft', 'approved', 'published', 'archived')
    ),
    CONSTRAINT "chk_tt_version_number" CHECK ("versionNumber" >= 1)
);

CREATE INDEX "idx_tt_versions_scope_status"
    ON "timetableVersions"("schoolId", "classId", "academicYearId", "termId", "status");

CREATE INDEX "idx_tt_versions_school_status"
    ON "timetableVersions"("schoolId", "status");

-- At most one published version per scope (term-specific and year-wide).
CREATE UNIQUE INDEX "uq_tt_versions_one_published_term"
    ON "timetableVersions"("schoolId", "classId", "academicYearId", "termId")
    WHERE "status" = 'published' AND "termId" IS NOT NULL;

CREATE UNIQUE INDEX "uq_tt_versions_one_published_year"
    ON "timetableVersions"("schoolId", "classId", "academicYearId")
    WHERE "status" = 'published' AND "termId" IS NULL;

-- Version numbers are unique per scope.
CREATE UNIQUE INDEX "uq_tt_versions_number_term"
    ON "timetableVersions"("schoolId", "classId", "academicYearId", "termId", "versionNumber")
    WHERE "termId" IS NOT NULL;

CREATE UNIQUE INDEX "uq_tt_versions_number_year"
    ON "timetableVersions"("schoolId", "classId", "academicYearId", "versionNumber")
    WHERE "termId" IS NULL;

ALTER TABLE "timetableVersions" ADD CONSTRAINT "timetableVersions_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "timetableVersions" ADD CONSTRAINT "timetableVersions_classId_fkey"
    FOREIGN KEY ("classId") REFERENCES "classes"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "timetableVersions" ADD CONSTRAINT "timetableVersions_academicYearId_fkey"
    FOREIGN KEY ("academicYearId") REFERENCES "academicYears"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "timetableVersions" ADD CONSTRAINT "timetableVersions_termId_fkey"
    FOREIGN KEY ("termId") REFERENCES "academicTerms"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "timetableVersions" ADD CONSTRAINT "timetableVersions_dayStructureId_fkey"
    FOREIGN KEY ("dayStructureId") REFERENCES "timetableDayStructures"("_id") ON DELETE RESTRICT ON UPDATE NO ACTION;
ALTER TABLE "timetableVersions" ADD CONSTRAINT "timetableVersions_basedOnVersionId_fkey"
    FOREIGN KEY ("basedOnVersionId") REFERENCES "timetableVersions"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- CreateTable: version entries (خلايا الشبكة)
CREATE TABLE "timetableVersionEntries" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "versionId" UUID NOT NULL,
    "dayOfWeek" VARCHAR(10) NOT NULL,
    "periodOrder" INTEGER NOT NULL,
    "teachingAssignmentId" UUID NOT NULL,
    "subjectId" UUID NOT NULL,
    "teacherId" UUID NOT NULL,
    "roomId" UUID,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "timetableVersionEntries_pkey" PRIMARY KEY ("_id"),
    CONSTRAINT "chk_tt_version_entry_day" CHECK (
        "dayOfWeek" IN ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday')
    ),
    CONSTRAINT "chk_tt_version_entry_period" CHECK ("periodOrder" >= 1)
);

CREATE UNIQUE INDEX "uq_tt_version_entry_cell"
    ON "timetableVersionEntries"("versionId", "dayOfWeek", "periodOrder");

CREATE INDEX "idx_tt_version_entries_school_teacher"
    ON "timetableVersionEntries"("schoolId", "teacherId");

CREATE INDEX "idx_tt_version_entries_school_room"
    ON "timetableVersionEntries"("schoolId", "roomId");

ALTER TABLE "timetableVersionEntries" ADD CONSTRAINT "timetableVersionEntries_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "timetableVersionEntries" ADD CONSTRAINT "timetableVersionEntries_versionId_fkey"
    FOREIGN KEY ("versionId") REFERENCES "timetableVersions"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "timetableVersionEntries" ADD CONSTRAINT "timetableVersionEntries_teachingAssignmentId_fkey"
    FOREIGN KEY ("teachingAssignmentId") REFERENCES "classSubjects"("_id") ON DELETE RESTRICT ON UPDATE NO ACTION;
ALTER TABLE "timetableVersionEntries" ADD CONSTRAINT "timetableVersionEntries_roomId_fkey"
    FOREIGN KEY ("roomId") REFERENCES "timetableRooms"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AlterTable: link live timetable rows to the published version entry
-- that materialized them (null = manually created legacy row).
ALTER TABLE "timetables" ADD COLUMN "versionEntryId" UUID;

CREATE UNIQUE INDEX "timetables_versionEntryId_key"
    ON "timetables"("versionEntryId");

ALTER TABLE "timetables" ADD CONSTRAINT "timetables_versionEntryId_fkey"
    FOREIGN KEY ("versionEntryId") REFERENCES "timetableVersionEntries"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;
