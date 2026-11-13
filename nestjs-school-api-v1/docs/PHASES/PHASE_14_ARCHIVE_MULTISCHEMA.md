## Phase 14 – Archive & Multi-schema

Purpose: Isolate archived schools in separate schema/DB with secure flows.

### Models/Areas

Archive DB/schema, Schema manager, Archive workflows

### Build Sequence

1. Enable `ArchiveModule` with SUPER_ADMIN protection
2. Copy/move data flows (with referential integrity)
3. Read-only access patterns; unarchive path
4. Backups and migration verification

### Exit Criteria

- Schools archived safely with isolation; reads audited; restores possible

### Verification

- Archive a school; ensure isolated access; attempt write → blocked
