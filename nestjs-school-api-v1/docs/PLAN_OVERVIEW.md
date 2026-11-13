## Backend Full-Scope Plan Overview

This document summarizes the full backend build covering all Prisma models. Detailed execution is split into phase files and per-module checklists.

### Phases

- PHASE_00_FOUNDATION
- PHASE_01_TENANCY_SECURITY
- PHASE_02_ACADEMIC_STRUCTURE
- PHASE_03_PEOPLE
- PHASE_04_LEARNING_FLOW
- PHASE_05_ATTENDANCE_CALENDAR
- PHASE_06_COMMUNICATIONS
- PHASE_07_PAYMENTS_CAFETERIA
- PHASE_08_TRANSPORT
- PHASE_09_LIBRARY
- PHASE_10_HEALTH
- PHASE_11_ACTIVITIES
- PHASE_12_ADMIN_OPERATIONS
- PHASE_13_UPLOADS_MEDIA
- PHASE_14_ARCHIVE_MULTISCHEMA
- PHASE_15_HARDENING_QA

### Deliverables

- Phase guides (one per phase)
- MODEL_MODULE_MAP.md (schema → modules mapping)
- CHECKLISTS/ (template + module-specific checklists)
- Links from docs/README.md

### Exit Criteria (Global)

- All phase exit criteria satisfied
- Swagger documented for all endpoints
- RBAC and school access enforced
- Seeds and migrations reproducible
- e2e tests for core flows per phase
