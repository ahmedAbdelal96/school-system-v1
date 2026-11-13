-- DropIndex
DROP INDEX "libraryBooks_isbn_key";

-- AlterTable
ALTER TABLE "borrowRecords" ADD COLUMN     "expectedReturnDate" TIMESTAMP(6),
ADD COLUMN     "renewCount" INTEGER DEFAULT 0;

-- CreateIndex
CREATE INDEX "idx_borrow_records_school_status" ON "borrowRecords"("schoolId", "status");

-- CreateIndex
CREATE INDEX "idx_borrow_records_overdue" ON "borrowRecords"("expectedReturnDate", "status");

-- CreateIndex
CREATE UNIQUE INDEX "idx_library_books_school_isbn" ON "libraryBooks"("schoolId", "isbn");

