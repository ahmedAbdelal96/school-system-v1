## Phase 10 – Health

Purpose: Track student medical records with strict permissions.

### Models

MedicalRecords

### Modules

Medical

### Build Sequence

1. MedicalRecords CRUD (sensitive data classification)
2. Access control: only authorized staff/parents (read), admins (manage)
3. Audit every access/update

### Exit Criteria

- Records lifecycle secured and audited; GDPR-like constraints respected

### Verification

- Attempt unauthorized access → 403; authorized users can CRUD
