-- Admin operations completion: additive only, no history deleted.
ALTER TABLE "activities" ADD COLUMN "kind" VARCHAR(30) NOT NULL DEFAULT 'activity',
 ADD COLUMN "feeAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
 ADD COLUMN "requiresParentConsent" BOOLEAN NOT NULL DEFAULT false,
 ADD COLUMN "isTemplate" BOOLEAN NOT NULL DEFAULT false,
 ADD COLUMN "sourceActivityId" UUID;
ALTER TABLE "activityRegistrations" ADD COLUMN "consentStatus" VARCHAR(20) NOT NULL DEFAULT 'not_required',
 ADD COLUMN "feeInvoiceId" UUID;
CREATE TABLE "medicalFollowUps" ("_id" UUID NOT NULL,"schoolId" UUID NOT NULL,"studentId" UUID NOT NULL,"medicalRecordId" UUID,"reason" VARCHAR(500) NOT NULL,"dueDate" DATE NOT NULL,"status" VARCHAR(20) NOT NULL DEFAULT 'open',"closedAt" TIMESTAMP(6),"closedBy" UUID,"closeNote" TEXT,"createdBy" UUID,"createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(6) NOT NULL,CONSTRAINT "medicalFollowUps_pkey" PRIMARY KEY ("_id"));
CREATE INDEX "idx_medical_followups_open" ON "medicalFollowUps"("schoolId","status","dueDate");
CREATE INDEX "idx_medical_followups_student" ON "medicalFollowUps"("schoolId","studentId");
CREATE TABLE "libraryStocktakes" ("_id" UUID NOT NULL,"schoolId" UUID NOT NULL,"status" VARCHAR(20) NOT NULL DEFAULT 'open',"note" TEXT,"startedBy" UUID,"closedBy" UUID,"closedAt" TIMESTAMP(6),"summary" JSONB,"createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(6) NOT NULL,CONSTRAINT "libraryStocktakes_pkey" PRIMARY KEY ("_id"));
CREATE INDEX "idx_library_stocktakes_school_status" ON "libraryStocktakes"("schoolId","status");
CREATE TABLE "libraryStocktakeCounts" ("_id" UUID NOT NULL,"schoolId" UUID NOT NULL,"stocktakeId" UUID NOT NULL,"bookId" UUID NOT NULL,"scannedCode" VARCHAR(100),"countedAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,CONSTRAINT "libraryStocktakeCounts_pkey" PRIMARY KEY ("_id"));
CREATE UNIQUE INDEX "uniq_stocktake_book" ON "libraryStocktakeCounts"("stocktakeId","bookId");
CREATE INDEX "idx_stocktake_counts_school" ON "libraryStocktakeCounts"("schoolId","stocktakeId");
ALTER TABLE "libraryStocktakeCounts" ADD CONSTRAINT "libraryStocktakeCounts_stocktakeId_fkey" FOREIGN KEY ("stocktakeId") REFERENCES "libraryStocktakes"("_id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE TABLE "busRouteStops" ("_id" UUID NOT NULL,"schoolId" UUID NOT NULL,"routeId" UUID NOT NULL,"name" VARCHAR(200) NOT NULL,"sequence" INTEGER NOT NULL DEFAULT 1,"pickupTime" VARCHAR(10),"isActive" BOOLEAN NOT NULL DEFAULT true,"createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(6) NOT NULL,CONSTRAINT "busRouteStops_pkey" PRIMARY KEY ("_id"));
CREATE INDEX "idx_bus_route_stops" ON "busRouteStops"("schoolId","routeId","sequence");
CREATE TABLE "employeeAttendance" ("_id" UUID NOT NULL,"schoolId" UUID NOT NULL,"employeeUserId" UUID NOT NULL,"date" DATE NOT NULL,"status" VARCHAR(20) NOT NULL,"note" TEXT,"recordedBy" UUID,"createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(6) NOT NULL,CONSTRAINT "employeeAttendance_pkey" PRIMARY KEY ("_id"));
CREATE UNIQUE INDEX "uniq_employee_attendance_day" ON "employeeAttendance"("schoolId","employeeUserId","date");
CREATE INDEX "idx_employee_attendance_day" ON "employeeAttendance"("schoolId","date","status");
CREATE TABLE "leavePolicies" ("_id" UUID NOT NULL,"schoolId" UUID NOT NULL,"workDaysPerMonth" INTEGER NOT NULL DEFAULT 30,"absenceDeductionRate" DECIMAL(5,2) NOT NULL DEFAULT 1,"lateDeductionRate" DECIMAL(5,2) NOT NULL DEFAULT 0,"leaveTypes" JSONB NOT NULL DEFAULT '[]',"updatedBy" UUID,"createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(6) NOT NULL,CONSTRAINT "leavePolicies_pkey" PRIMARY KEY ("_id"));
CREATE UNIQUE INDEX "leavePolicies_schoolId_key" ON "leavePolicies"("schoolId");
CREATE TABLE "admissionLinks" ("_id" UUID NOT NULL,"schoolId" UUID NOT NULL,"code" VARCHAR(64) NOT NULL,"isActive" BOOLEAN NOT NULL DEFAULT true,"createdBy" UUID,"createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(6) NOT NULL,CONSTRAINT "admissionLinks_pkey" PRIMARY KEY ("_id"));
CREATE UNIQUE INDEX "admissionLinks_schoolId_key" ON "admissionLinks"("schoolId");
CREATE UNIQUE INDEX "admissionLinks_code_key" ON "admissionLinks"("code");
CREATE TABLE "admissionApplications" ("_id" UUID NOT NULL,"schoolId" UUID NOT NULL,"trackingCode" VARCHAR(32) NOT NULL,"parentName" VARCHAR(255) NOT NULL,"parentPhone" VARCHAR(30) NOT NULL,"parentEmail" VARCHAR(150),"studentName" VARCHAR(255) NOT NULL,"birthDate" DATE,"gender" VARCHAR(20),"gradeLevelId" UUID,"classId" UUID,"academicYearId" UUID,"notes" TEXT,"status" VARCHAR(30) NOT NULL DEFAULT 'submitted',"studentId" UUID,"reviewedBy" UUID,"reviewNotes" TEXT,"submittedIpHash" VARCHAR(64),"createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(6) NOT NULL,CONSTRAINT "admissionApplications_pkey" PRIMARY KEY ("_id"));
CREATE UNIQUE INDEX "admissionApplications_trackingCode_key" ON "admissionApplications"("trackingCode");
CREATE INDEX "idx_admission_applications_queue" ON "admissionApplications"("schoolId","status","createdAt");
CREATE INDEX "idx_admission_applications_phone" ON "admissionApplications"("schoolId","parentPhone");
CREATE TABLE "studentGatePasses" ("_id" UUID NOT NULL,"schoolId" UUID NOT NULL,"studentId" UUID NOT NULL,"tokenHash" VARCHAR(64) NOT NULL,"isActive" BOOLEAN NOT NULL DEFAULT true,"issuedBy" UUID,"createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(6) NOT NULL,CONSTRAINT "studentGatePasses_pkey" PRIMARY KEY ("_id"));
CREATE UNIQUE INDEX "studentGatePasses_tokenHash_key" ON "studentGatePasses"("tokenHash");
CREATE UNIQUE INDEX "uniq_gate_pass_student" ON "studentGatePasses"("schoolId","studentId");
CREATE TABLE "jobVacancies" ("_id" UUID NOT NULL,"schoolId" UUID NOT NULL,"title" VARCHAR(255) NOT NULL,"department" VARCHAR(100),"description" TEXT,"status" VARCHAR(20) NOT NULL DEFAULT 'open',"createdBy" UUID,"createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(6) NOT NULL,CONSTRAINT "jobVacancies_pkey" PRIMARY KEY ("_id"));
CREATE INDEX "idx_job_vacancies_school_status" ON "jobVacancies"("schoolId","status");
CREATE TABLE "jobApplications" ("_id" UUID NOT NULL,"schoolId" UUID NOT NULL,"vacancyId" UUID NOT NULL,"applicantName" VARCHAR(255) NOT NULL,"phone" VARCHAR(30),"email" VARCHAR(150),"notes" TEXT,"status" VARCHAR(30) NOT NULL DEFAULT 'new',"createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(6) NOT NULL,CONSTRAINT "jobApplications_pkey" PRIMARY KEY ("_id"));
CREATE INDEX "idx_job_applications_queue" ON "jobApplications"("schoolId","vacancyId","status");
ALTER TABLE "jobApplications" ADD CONSTRAINT "jobApplications_vacancyId_fkey" FOREIGN KEY ("vacancyId") REFERENCES "jobVacancies"("_id") ON DELETE CASCADE ON UPDATE CASCADE;
