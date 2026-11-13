-- CreateTable
CREATE TABLE "moduleCounters" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "module" VARCHAR(100) NOT NULL,
    "scope" VARCHAR(100) NOT NULL DEFAULT 'list',
    "counterKey" VARCHAR(120) NOT NULL,
    "value" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "moduleCounters_pkey" PRIMARY KEY ("_id"),
    CONSTRAINT "moduleCounters_value_nonnegative" CHECK ("value" >= 0)
);

-- CreateIndex
CREATE UNIQUE INDEX "uq_module_counters_scope_key" ON "moduleCounters"("schoolId", "module", "scope", "counterKey");

-- CreateIndex
CREATE INDEX "idx_module_counters_scope" ON "moduleCounters"("schoolId", "module", "scope");

-- CreateIndex
CREATE INDEX "idx_module_counters_module_scope" ON "moduleCounters"("module", "scope");

-- AddForeignKey
ALTER TABLE "moduleCounters" ADD CONSTRAINT "moduleCounters_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
