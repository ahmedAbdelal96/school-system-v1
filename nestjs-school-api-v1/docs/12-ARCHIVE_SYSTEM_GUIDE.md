# 🗄️ Archive System - Complete Guide

## 📋 Table of Contents

1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Setup Instructions](#setup-instructions)
4. [Database Structure](#database-structure)
5. [API Endpoints](#api-endpoints)
6. [Usage Examples](#usage-examples)
7. [Security](#security)
8. [Maintenance](#maintenance)
9. [Troubleshooting](#troubleshooting)

---

## 🎯 Overview

The **Archive System** is a separate, isolated module for archiving deleted schools and all their related data. It uses a **completely separate database** to ensure:

- ✅ **Data Safety**: Archived data never interferes with production
- ✅ **Performance**: Production database stays clean and fast
- ✅ **Compliance**: Meet legal requirements for data retention
- ✅ **Recovery**: Ability to restore schools if needed
- ✅ **Isolation**: Any issues with archive don't affect production

### Key Features

- **Separate Database**: Uses `smartSchool_archive` database
- **Complete Data Archiving**: Archives schools with ALL related data
- **Audit Trail**: Every action is logged
- **Superadmin Only**: Strict access control
- **Checksum Verification**: Data integrity checks
- **Statistics & Monitoring**: Track archive database size and contents

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Production System                        │
│  ┌─────────────────┐         ┌─────────────────┐           │
│  │  Schools Module │         │  Archive Module │           │
│  │                 │         │  (Superadmin)   │           │
│  │  - Create       │         │  - Archive      │           │
│  │  - Update       │         │  - Restore      │           │
│  │  - Soft Delete  │────────▶│  - Delete       │           │
│  └─────────────────┘         └─────────────────┘           │
│         │                             │                      │
│         │                             │                      │
│         ▼                             ▼                      │
│  ┌─────────────────┐         ┌─────────────────┐           │
│  │  Production DB  │         │   Archive DB    │           │
│  │  smartSchool    │         │smartSchool_     │           │
│  │                 │         │    archive      │           │
│  │  - Active data  │         │  - Deleted data │           │
│  │  - Fast queries │         │  - Historical   │           │
│  └─────────────────┘         └─────────────────┘           │
└─────────────────────────────────────────────────────────────┘
```

### Database Separation

| Feature         | Production DB    | Archive DB             |
| --------------- | ---------------- | ---------------------- |
| **Name**        | `smartSchool`    | `smartSchool_archive`  |
| **Purpose**     | Active schools   | Deleted schools        |
| **Size**        | Optimized, clean | Can grow large         |
| **Performance** | Critical         | Less critical          |
| **Access**      | All roles        | Superadmin only        |
| **Connection**  | `PrismaService`  | `ArchivePrismaService` |

---

## 🛠️ Setup Instructions

### Step 1: Create Archive Database

```sql
-- Connect to PostgreSQL
CREATE DATABASE smartSchool_archive;

-- Grant permissions
GRANT ALL PRIVILEGES ON DATABASE smartSchool_archive TO your_user;
```

### Step 2: Configure Environment Variables

Add to your `.env` file:

```env
# Archive Database Connection
ARCHIVE_DATABASE_URL="postgresql://username:password@localhost:5432/smartSchool_archive?schema=public"

# Optional: Archive database shadow (for migrations)
ARCHIVE_SHADOW_DATABASE_URL="postgresql://username:password@localhost:5432/smartSchool_archive_shadow?schema=public"
```

### Step 3: Generate Prisma Client

```bash
# Generate the archive Prisma client
npx prisma generate --schema=prisma/archive.schema.prisma

# Run migrations to create archive tables
npx prisma migrate dev --schema=prisma/archive.schema.prisma --name init_archive
```

### Step 4: Register Archive Module

In `app.module.ts`:

```typescript
import { ArchiveModule } from './modules/archive/archive.module';

@Module({
  imports: [
    // ... other modules
    ArchiveModule, // Add this
  ],
})
export class AppModule {}
```

### Step 5: Verify Setup

```bash
# Start your application
npm run start:dev

# Check Swagger documentation
# Navigate to: http://localhost:8000/api
# Look for "🗄️ Archive Management" section
```

---

## 🗄️ Database Structure

### Archive Metadata Table

Tracks all archived schools with metadata.

```typescript
model ArchiveMetadata {
  id                    String      @id @default(uuid())
  originalSchoolId      String      // Original school ID from production
  schoolName            String
  schoolNameAr          String?

  // Who archived it
  archivedBy            String
  archivedByName        String
  archivedByEmail       String
  archivedAt            DateTime

  // Why archived
  archiveReason         String?
  archiveNotes          String?

  // Statistics
  totalUsers            Int
  totalStudents         Int
  totalTeachers         Int
  totalParents          Int
  totalClasses          Int

  // Data integrity
  dataChecksum          String?     // MD5 hash

  // Relations
  school                ArchivedSchools?
  users                 ArchivedUsers[]
  students              ArchivedStudents[]
  teachers              ArchivedTeachers[]
  parents               ArchivedParents[]
  classes               ArchivedClasses[]
}
```

### Archived Data Tables

- `ArchivedSchools` - Complete school snapshot
- `ArchivedUsers` - All users from the school
- `ArchivedStudents` - All students
- `ArchivedTeachers` - All teachers
- `ArchivedParents` - All parents
- `ArchivedClasses` - All classes

### Audit Log Table

```typescript
model ArchiveAuditLog {
  action        String      // ARCHIVE, RESTORE, DELETE, VIEW
  entityType    String      // SCHOOL, USER, etc.
  performedBy   String
  performedAt   DateTime
  success       Boolean
  errorMessage  String?
}
```

---

## 🔌 API Endpoints

### 1. Archive a School

```http
POST /archive/school
Authorization: Bearer <superadmin_token>
Content-Type: application/json

{
  "schoolId": "uuid",
  "reason": "School closed permanently",
  "notes": "All students transferred to other schools"
}
```

**Response:**

```json
{
  "success": true,
  "archiveId": "uuid",
  "message": "School archived successfully",
  "stats": {
    "totalUsers": 150,
    "totalStudents": 100,
    "totalTeachers": 20,
    "totalParents": 80,
    "totalClasses": 10
  }
}
```

### 2. List Archived Schools

```http
GET /archive/schools?page=1&limit=10&search=Al Noor
Authorization: Bearer <superadmin_token>
```

**Response:**

```json
{
  "data": [
    {
      "id": "uuid",
      "schoolName": "Al Noor School",
      "archivedAt": "2024-10-15T10:30:00Z",
      "archivedBy": "uuid",
      "archivedByName": "Admin Name",
      "totalUsers": 150,
      "school": {
        /* school details */
      }
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 25,
    "totalPages": 3
  }
}
```

### 3. Get Archive Statistics

```http
GET /archive/stats
Authorization: Bearer <superadmin_token>
```

**Response:**

```json
{
  "totalArchives": 25,
  "totalArchivedSchools": 25,
  "totalArchivedUsers": 3750,
  "totalArchivedStudents": 2500,
  "totalArchivedTeachers": 500,
  "lastArchiveDate": "2024-10-15T10:30:00Z",
  "databaseSize": "125 MB"
}
```

### 4. Restore Archived School

```http
POST /archive/restore
Authorization: Bearer <superadmin_token>
Content-Type: application/json

{
  "archiveId": "uuid",
  "notes": "School reopening after renovation"
}
```

⚠️ **Status**: Not yet implemented

### 5. Permanently Delete Archive

```http
DELETE /archive/permanent
Authorization: Bearer <superadmin_token>
Content-Type: application/json

{
  "archiveId": "uuid",
  "reason": "Data retention period expired (7 years)",
  "notes": "Legal requirement met"
}
```

⚠️ **WARNING**: This is PERMANENT and CANNOT be undone!

---

## 💡 Usage Examples

### Example 1: Archive a School That Closed

```typescript
// As a Superadmin
const result = await fetch('http://localhost:8000/archive/school', {
  method: 'POST',
  headers: {
    Authorization: 'Bearer YOUR_TOKEN',
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    schoolId: '123e4567-e89b-12d3-a456-426614174000',
    reason: 'School closed due to low enrollment',
    notes: 'Students transferred to nearby school. Staff reassigned.',
  }),
});

// Archive process:
// 1. ✅ Validates school exists
// 2. ✅ Fetches ALL related data (users, students, classes, etc.)
// 3. ✅ Creates archive metadata
// 4. ✅ Copies all data to archive database
// 5. ✅ Deletes from production database
// 6. ✅ Creates audit log
```

### Example 2: Search Archived Schools

```typescript
const response = await fetch('http://localhost:8000/archive/schools?search=Al&page=1&limit=10', {
  headers: { Authorization: 'Bearer YOUR_TOKEN' },
});

const { data, pagination } = await response.json();
// Browse through archived schools
```

### Example 3: Check Archive Statistics

```typescript
const stats = await fetch('http://localhost:8000/archive/stats', {
  headers: { Authorization: 'Bearer YOUR_TOKEN' },
});

console.log(await stats.json());
// {
//   totalArchives: 25,
//   databaseSize: "125 MB",
//   ...
// }
```

---

## 🔒 Security

### Access Control

- **Role Required**: `Superadmin` ONLY
- **Authentication**: JWT Bearer Token
- **Authorization**: Role-based access control via `@Roles(RoleType.Superadmin)` decorator

### Audit Trail

Every operation is logged:

- Who performed the action
- When it was performed
- What was archived/restored/deleted
- Success or failure
- IP address and user agent (if available)

### Data Integrity

- **Checksum**: MD5 hash created for archived data
- **Verification**: Can verify data wasn't corrupted
- **Transaction**: All archive operations are atomic

---

## 🔧 Maintenance

### Regular Maintenance Tasks

#### 1. Monitor Archive Database Size

```sql
-- Check database size
SELECT pg_size_pretty(pg_database_size('smartSchool_archive'));

-- Check table sizes
SELECT
  schemaname,
  tablename,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS size
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;
```

#### 2. Cleanup Old Archives (Optional)

If you want to automatically delete archives older than X years:

```typescript
// In a scheduled job (cron)
await archivePrismaService.cleanupOldArchives(2555); // 7 years in days

// ⚠️ WARNING: This permanently deletes archives!
```

#### 3. Backup Archive Database

```bash
# Regular backup
pg_dump -h localhost -U username -d smartSchool_archive > archive_backup_$(date +%Y%m%d).sql

# Compressed backup
pg_dump -h localhost -U username -d smartSchool_archive | gzip > archive_backup_$(date +%Y%m%d).sql.gz
```

#### 4. Vacuum and Analyze

```sql
-- After large deletions
VACUUM ANALYZE;

-- Full vacuum (requires downtime)
VACUUM FULL;
```

---

## 🐛 Troubleshooting

### Issue 1: "ARCHIVE_DATABASE_URL is not defined"

**Solution:**

```env
# Add to .env file
ARCHIVE_DATABASE_URL="postgresql://username:password@localhost:5432/smartSchool_archive"
```

### Issue 2: "Cannot find module '.prisma/archive-client'"

**Solution:**

```bash
# Generate archive Prisma client
npx prisma generate --schema=prisma/archive.schema.prisma
```

### Issue 3: "Archive database connection failed"

**Solutions:**

1. Verify database exists:

   ```sql
   SELECT datname FROM pg_database WHERE datname = 'smartSchool_archive';
   ```

2. Check connection string in `.env`

3. Verify user permissions:
   ```sql
   GRANT ALL PRIVILEGES ON DATABASE smartSchool_archive TO your_user;
   ```

### Issue 4: "Archive failed - transaction error"

**Possible causes:**

- Production database connection lost
- Archive database connection lost
- Disk space full
- Permissions issue

**Solution:**

1. Check logs for specific error
2. Verify both database connections
3. Check disk space
4. Verify user has necessary permissions

### Issue 5: "School already marked as deleted"

**Solution:**
The school might have been soft-deleted. Either:

1. Restore it first in production, then archive
2. Or hard delete it from production, it won't be in archive

---

## 📊 Best Practices

### 1. Archive Workflow

```
School Closure Decision
  ↓
Soft Delete First (safety period)
  ↓
Wait 30-90 days (optional cooling period)
  ↓
Archive to Archive Database
  ↓
Data is safe and recoverable
  ↓
After 7 years (or legal requirement)
  ↓
Permanent Delete from Archive
```

### 2. When to Archive

✅ **DO Archive:**

- Schools permanently closed
- Schools that won't return
- After legal cooling-off period

❌ **DON'T Archive:**

- Temporary school closures
- Schools on vacation/break
- Schools with payment issues (resolve first)

### 3. Recovery Planning

- Keep archive database backed up regularly
- Test restore procedure periodically
- Document reasons for archiving
- Maintain audit trail

---

## 🎓 Training

### For Superadmins

1. **Understand the Impact**: Archiving moves data out of production
2. **Check Twice**: Verify school ID before archiving
3. **Document Reason**: Always provide clear reason
4. **Monitor Size**: Keep eye on archive database size
5. **Regular Backups**: Ensure archive database is backed up

### Common Questions

**Q: Can I restore an archived school?**
A: The endpoint exists but restore functionality is not yet implemented. Data is preserved for future implementation.

**Q: How long should I keep archives?**
A: Depends on your legal requirements. Common: 5-7 years.

**Q: What happens if archive fails?**
A: The operation is atomic. If it fails, nothing is deleted from production.

**Q: Can I delete just users, not the whole school?**
A: No, the archive system works at school level. It archives the entire school with all its data.

---

## 📞 Support

For issues or questions:

1. Check this documentation
2. Check application logs
3. Check archive audit logs
4. Contact system administrator

---

## 📝 Changelog

### Version 1.0.0 (Initial Release)

- ✅ Archive school functionality
- ✅ List archived schools
- ✅ Archive statistics
- ✅ Permanent delete
- ✅ Audit logging
- ✅ Complete documentation

### Planned Features

- 🔄 Restore archived school
- 📧 Email notifications on archive
- 📊 Advanced analytics
- 🗜️ Automatic compression of old archives
- 🔍 Full-text search in archives

---

**⚠️ REMEMBER**: The archive system is for DELETED schools. Active schools should never be archived!
