## Phase 09 – Library

Purpose: Manage catalog and borrowing lifecycle.

### Models

LibraryBooks, BorrowRecords

### Modules

Library

### Build Sequence

1. Books CRUD (ISBN, copies, categories)
2. BorrowRecords (issue/return; due dates; penalties)
3. Reports (overdue, borrower history)

### Exit Criteria

- Borrow/return flows enforced; penalties computed

### Verification

- Issue book; simulate overdue; verify fee calculation
