CREATE TABLE "driver_trips" (
  "id" UUID PRIMARY KEY,
  "schoolId" UUID NOT NULL REFERENCES "schools"("_id"),
  "routeId" UUID NOT NULL REFERENCES "busRoutes"("_id"),
  "busId" UUID NOT NULL REFERENCES "buses"("_id"),
  "driverId" UUID NOT NULL REFERENCES "users"("_id"),
  "startedAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "endedAt" TIMESTAMP(6)
);
CREATE UNIQUE INDEX "driver_trips_one_open_bus" ON "driver_trips" ("schoolId", "busId") WHERE "endedAt" IS NULL;
CREATE INDEX "driver_trips_driver_open" ON "driver_trips" ("schoolId", "driverId", "endedAt");
CREATE TABLE "driver_trip_students" (
  "tripId" UUID NOT NULL REFERENCES "driver_trips"("id"),
  "schoolId" UUID NOT NULL REFERENCES "schools"("_id"),
  "studentId" UUID NOT NULL REFERENCES "students"("_id"),
  PRIMARY KEY ("tripId", "studentId")
);
CREATE TABLE "driver_trip_events" (
  "id" UUID PRIMARY KEY,
  "tripId" UUID NOT NULL,
  "studentId" UUID NOT NULL,
  "action" VARCHAR(10) NOT NULL CHECK ("action" IN ('BOARDED','EXITED')),
  "recordedAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY ("tripId", "studentId") REFERENCES "driver_trip_students"("tripId", "studentId"),
  UNIQUE ("tripId", "studentId", "action")
);
CREATE INDEX "driver_trip_events_student" ON "driver_trip_events" ("tripId", "studentId", "recordedAt");
