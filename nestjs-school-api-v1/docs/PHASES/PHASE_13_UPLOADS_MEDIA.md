## Phase 13 – Uploads & Media

Purpose: Manage files and media lifecycle.

### Models

Uploads, MediaFiles

### Modules

Uploads (enhance), Media

### Build Sequence

1. Uploads: provider abstraction, validation, thumbnails, retention
2. Media files: linking to entities; versions; dedup/orphan cleanup
3. Download permissions and signed URLs (if external)

### Exit Criteria

- Stable file lifecycle; no orphans; thumbnails generated

### Verification

- Upload/update/delete across modules; cleanup job removes orphans
