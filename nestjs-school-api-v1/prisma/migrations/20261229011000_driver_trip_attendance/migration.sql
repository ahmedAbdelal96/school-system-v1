ALTER TABLE "driver_trip_students" ADD COLUMN "attendanceSessionId" UUID;
UPDATE "driver_trip_students" SET "attendanceSessionId" = gen_random_uuid();
ALTER TABLE "driver_trip_students" ALTER COLUMN "attendanceSessionId" SET NOT NULL;
CREATE UNIQUE INDEX "driver_trip_students_session_unique" ON "driver_trip_students" ("attendanceSessionId");
ALTER TABLE "driver_trip_events" ADD COLUMN "attendanceId" UUID REFERENCES "attendance"("_id");
