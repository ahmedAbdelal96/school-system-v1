-- Assessment policy, certificates & control (سياسة تقييم ودرجات وشهادات وكنترول).
--
-- Additive only: new tables + nullable link columns on grades/exams/
-- homework, so it applies on a fresh database and on an existing one
-- without touching recorded data. Every new table carries a mandatory
-- schoolId so the central tenant enforcement covers it. All country/
-- school rules (components, weights, pass percent, second-round
-- allowance, bands, grace) are data, never code.

-- AlterTable: grades gain term / teaching assignment / policy component
-- and an explicit absent flag (غائب is recorded zero, never "missing").
ALTER TABLE "grades" ADD COLUMN "termId" UUID;
ALTER TABLE "grades" ADD COLUMN "classSubjectId" UUID;
ALTER TABLE "grades" ADD COLUMN "componentId" UUID;
ALTER TABLE "grades" ADD COLUMN "isAbsent" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable: exams/homework optionally link to term/assignment/component.
ALTER TABLE "exams" ADD COLUMN "termId" UUID;
ALTER TABLE "exams" ADD COLUMN "classSubjectId" UUID;
ALTER TABLE "exams" ADD COLUMN "componentId" UUID;

ALTER TABLE "homework" ADD COLUMN "termId" UUID;
ALTER TABLE "homework" ADD COLUMN "classSubjectId" UUID;
ALTER TABLE "homework" ADD COLUMN "componentId" UUID;

-- CreateTable: assessment policies (one active per year/term/grade scope)
CREATE TABLE "assessmentPolicies" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "academicYearId" UUID NOT NULL,
    "termId" UUID NOT NULL,
    "gradeLevelId" UUID NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',
    "passPercent" DECIMAL(5,2) NOT NULL DEFAULT 50,
    "secondRoundMaxFailed" INTEGER NOT NULL DEFAULT 2,
    "createdBy" UUID,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "assessmentPolicies_pkey" PRIMARY KEY ("_id"),
    CONSTRAINT "chk_assessment_policy_pass_percent" CHECK ("passPercent" > 0 AND "passPercent" <= 100),
    CONSTRAINT "chk_assessment_policy_second_round" CHECK ("secondRoundMaxFailed" >= 0)
);

CREATE INDEX "idx_assessment_policies_scope"
    ON "assessmentPolicies"("schoolId", "academicYearId", "termId", "gradeLevelId", "status");

-- At most one active policy per scope, enforced by the database too.
CREATE UNIQUE INDEX "uq_assessment_policy_one_active_per_scope"
    ON "assessmentPolicies"("schoolId", "academicYearId", "termId", "gradeLevelId")
    WHERE "status" = 'active';

-- CreateTable: policy components (مكونات)
CREATE TABLE "assessmentComponents" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "policyId" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "nameAr" VARCHAR(100) DEFAULT '',
    "maxScore" DECIMAL(8,2) NOT NULL,
    "weight" DECIMAL(8,2) NOT NULL DEFAULT 1,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "sourceType" VARCHAR(20) NOT NULL DEFAULT 'manual',
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "assessmentComponents_pkey" PRIMARY KEY ("_id"),
    CONSTRAINT "chk_assessment_component_max_score" CHECK ("maxScore" > 0),
    CONSTRAINT "chk_assessment_component_weight" CHECK ("weight" > 0)
);

CREATE INDEX "idx_assessment_components_policy"
    ON "assessmentComponents"("schoolId", "policyId", "displayOrder");

-- CreateTable: grade bands (تقديرات)
CREATE TABLE "assessmentBands" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "policyId" UUID NOT NULL,
    "labelAr" VARCHAR(50) NOT NULL,
    "minPercent" DECIMAL(5,2) NOT NULL,
    "maxPercent" DECIMAL(5,2) NOT NULL,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "assessmentBands_pkey" PRIMARY KEY ("_id"),
    CONSTRAINT "chk_assessment_band_range" CHECK (
        "minPercent" >= 0 AND "maxPercent" <= 100 AND "minPercent" < "maxPercent"
    )
);

CREATE INDEX "idx_assessment_bands_policy"
    ON "assessmentBands"("schoolId", "policyId", "displayOrder");

-- CreateTable: grade change log (سجل تغيير درجة)
CREATE TABLE "gradeChangeLogs" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "gradeId" UUID,
    "studentId" UUID NOT NULL,
    "subjectId" UUID,
    "componentId" UUID,
    "classId" UUID,
    "termId" UUID,
    "oldScore" DECIMAL(8,2),
    "newScore" DECIMAL(8,2),
    "oldIsAbsent" BOOLEAN NOT NULL DEFAULT false,
    "newIsAbsent" BOOLEAN NOT NULL DEFAULT false,
    "source" VARCHAR(30) NOT NULL,
    "reason" VARCHAR(500),
    "changedBy" UUID,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gradeChangeLogs_pkey" PRIMARY KEY ("_id")
);

CREATE INDEX "idx_grade_change_logs_student"
    ON "gradeChangeLogs"("schoolId", "studentId", "createdAt");
CREATE INDEX "idx_grade_change_logs_grade"
    ON "gradeChangeLogs"("schoolId", "gradeId");

-- CreateTable: published certificate snapshots (شهادات لقطة)
CREATE TABLE "certificates" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "classId" UUID NOT NULL,
    "gradeLevelId" UUID NOT NULL,
    "academicYearId" UUID NOT NULL,
    "termId" UUID NOT NULL,
    "policyId" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" VARCHAR(20) NOT NULL DEFAULT 'published',
    "resultStatus" VARCHAR(20) NOT NULL,
    "total" DECIMAL(10,2),
    "maxTotal" DECIMAL(10,2),
    "percent" DECIMAL(5,2),
    "band" VARCHAR(50),
    "rank" INTEGER,
    "snapshot" JSONB NOT NULL,
    "publishedBy" UUID,
    "publishedAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "supersededAt" TIMESTAMP(6),
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "certificates_pkey" PRIMARY KEY ("_id")
);

CREATE UNIQUE INDEX "uq_certificates_student_term_version"
    ON "certificates"("schoolId", "studentId", "academicYearId", "termId", "version");
CREATE INDEX "idx_certificates_class_term"
    ON "certificates"("schoolId", "classId", "academicYearId", "termId", "status");

-- CreateTable: control batches (كنترول)
CREATE TABLE "controlBatches" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "examId" UUID,
    "classId" UUID NOT NULL,
    "subjectId" UUID NOT NULL,
    "academicYearId" UUID NOT NULL,
    "termId" UUID NOT NULL,
    "componentId" UUID NOT NULL,
    "graceMax" DECIMAL(8,2) NOT NULL DEFAULT 0,
    "status" VARCHAR(20) NOT NULL DEFAULT 'open',
    "createdBy" UUID,
    "graceAppliedBy" UUID,
    "graceAppliedAt" TIMESTAMP(6),
    "finalizedBy" UUID,
    "finalizedAt" TIMESTAMP(6),
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "controlBatches_pkey" PRIMARY KEY ("_id"),
    CONSTRAINT "chk_control_batch_grace_max" CHECK ("graceMax" >= 0)
);

CREATE INDEX "idx_control_batches_scope"
    ON "controlBatches"("schoolId", "classId", "academicYearId", "termId");

-- CreateTable: control entries (أوراق بأرقام سرية وإدخال مزدوج)
CREATE TABLE "controlEntries" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "batchId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "secretNumber" VARCHAR(20),
    "firstScore" DECIMAL(8,2),
    "firstEnteredBy" UUID,
    "firstEnteredAt" TIMESTAMP(6),
    "secondScore" DECIMAL(8,2),
    "secondEnteredBy" UUID,
    "secondEnteredAt" TIMESTAMP(6),
    "resolvedScore" DECIMAL(8,2),
    "resolvedBy" UUID,
    "resolvedAt" TIMESTAMP(6),
    "resolveNote" VARCHAR(500),
    "graceApplied" DECIMAL(8,2) NOT NULL DEFAULT 0,
    "graceAppliedBy" UUID,
    "finalScore" DECIMAL(8,2),
    "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "controlEntries_pkey" PRIMARY KEY ("_id"),
    CONSTRAINT "chk_control_entry_grace" CHECK ("graceApplied" >= 0)
);

CREATE UNIQUE INDEX "uq_control_entry_batch_student"
    ON "controlEntries"("batchId", "studentId");
CREATE UNIQUE INDEX "uq_control_entry_batch_secret"
    ON "controlEntries"("batchId", "secretNumber")
    WHERE "secretNumber" IS NOT NULL;
CREATE INDEX "idx_control_entries_batch_secret"
    ON "controlEntries"("schoolId", "batchId", "secretNumber");

-- Grades: one live component grade per student per subject (the
-- component belongs to the grade policy, shared by every subject);
-- assessment scope index.
CREATE UNIQUE INDEX "uq_grades_student_subject_component"
    ON "grades"("studentId", "subjectId", "componentId")
    WHERE "componentId" IS NOT NULL AND "isDeleted" = false;
CREATE INDEX "idx_grades_assessment_scope"
    ON "grades"("schoolId", "classId", "subjectId", "termId");
CREATE INDEX "idx_grades_component" ON "grades"("componentId");

-- Foreign keys
ALTER TABLE "assessmentPolicies" ADD CONSTRAINT "assessmentPolicies_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "assessmentPolicies" ADD CONSTRAINT "assessmentPolicies_academicYearId_fkey"
    FOREIGN KEY ("academicYearId") REFERENCES "academicYears"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "assessmentPolicies" ADD CONSTRAINT "assessmentPolicies_termId_fkey"
    FOREIGN KEY ("termId") REFERENCES "academicTerms"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "assessmentPolicies" ADD CONSTRAINT "assessmentPolicies_gradeLevelId_fkey"
    FOREIGN KEY ("gradeLevelId") REFERENCES "gradeLevels"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "assessmentComponents" ADD CONSTRAINT "assessmentComponents_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "assessmentComponents" ADD CONSTRAINT "assessmentComponents_policyId_fkey"
    FOREIGN KEY ("policyId") REFERENCES "assessmentPolicies"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "assessmentBands" ADD CONSTRAINT "assessmentBands_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "assessmentBands" ADD CONSTRAINT "assessmentBands_policyId_fkey"
    FOREIGN KEY ("policyId") REFERENCES "assessmentPolicies"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "gradeChangeLogs" ADD CONSTRAINT "gradeChangeLogs_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "gradeChangeLogs" ADD CONSTRAINT "gradeChangeLogs_gradeId_fkey"
    FOREIGN KEY ("gradeId") REFERENCES "grades"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "gradeChangeLogs" ADD CONSTRAINT "gradeChangeLogs_studentId_fkey"
    FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "certificates" ADD CONSTRAINT "certificates_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_studentId_fkey"
    FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_classId_fkey"
    FOREIGN KEY ("classId") REFERENCES "classes"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_gradeLevelId_fkey"
    FOREIGN KEY ("gradeLevelId") REFERENCES "gradeLevels"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_academicYearId_fkey"
    FOREIGN KEY ("academicYearId") REFERENCES "academicYears"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_termId_fkey"
    FOREIGN KEY ("termId") REFERENCES "academicTerms"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_policyId_fkey"
    FOREIGN KEY ("policyId") REFERENCES "assessmentPolicies"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

ALTER TABLE "controlBatches" ADD CONSTRAINT "controlBatches_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "controlBatches" ADD CONSTRAINT "controlBatches_examId_fkey"
    FOREIGN KEY ("examId") REFERENCES "exams"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "controlBatches" ADD CONSTRAINT "controlBatches_classId_fkey"
    FOREIGN KEY ("classId") REFERENCES "classes"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "controlBatches" ADD CONSTRAINT "controlBatches_subjectId_fkey"
    FOREIGN KEY ("subjectId") REFERENCES "subjects"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "controlBatches" ADD CONSTRAINT "controlBatches_academicYearId_fkey"
    FOREIGN KEY ("academicYearId") REFERENCES "academicYears"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "controlBatches" ADD CONSTRAINT "controlBatches_termId_fkey"
    FOREIGN KEY ("termId") REFERENCES "academicTerms"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "controlBatches" ADD CONSTRAINT "controlBatches_componentId_fkey"
    FOREIGN KEY ("componentId") REFERENCES "assessmentComponents"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "controlEntries" ADD CONSTRAINT "controlEntries_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "controlEntries" ADD CONSTRAINT "controlEntries_batchId_fkey"
    FOREIGN KEY ("batchId") REFERENCES "controlBatches"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "controlEntries" ADD CONSTRAINT "controlEntries_studentId_fkey"
    FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "grades" ADD CONSTRAINT "grades_termId_fkey"
    FOREIGN KEY ("termId") REFERENCES "academicTerms"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "grades" ADD CONSTRAINT "grades_classSubjectId_fkey"
    FOREIGN KEY ("classSubjectId") REFERENCES "classSubjects"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "grades" ADD CONSTRAINT "grades_componentId_fkey"
    FOREIGN KEY ("componentId") REFERENCES "assessmentComponents"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

ALTER TABLE "exams" ADD CONSTRAINT "exams_termId_fkey"
    FOREIGN KEY ("termId") REFERENCES "academicTerms"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "exams" ADD CONSTRAINT "exams_classSubjectId_fkey"
    FOREIGN KEY ("classSubjectId") REFERENCES "classSubjects"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "exams" ADD CONSTRAINT "exams_componentId_fkey"
    FOREIGN KEY ("componentId") REFERENCES "assessmentComponents"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

ALTER TABLE "homework" ADD CONSTRAINT "homework_termId_fkey"
    FOREIGN KEY ("termId") REFERENCES "academicTerms"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "homework" ADD CONSTRAINT "homework_classSubjectId_fkey"
    FOREIGN KEY ("classSubjectId") REFERENCES "classSubjects"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "homework" ADD CONSTRAINT "homework_componentId_fkey"
    FOREIGN KEY ("componentId") REFERENCES "assessmentComponents"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;
