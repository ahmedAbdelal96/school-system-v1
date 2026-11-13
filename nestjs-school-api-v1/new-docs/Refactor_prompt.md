# Module Refactoring Prompt (Optimized)

## Quick Command
```
Refactor [MODULE_NAME] following students module pattern. Reference: src/modules/students/
```

---

## Strategy: Token-Efficient Refactoring

### Phase 1: Analysis (Read-Only)
```
1. Read [module].service.ts - identify methods to split
2. Read prisma schema - check existing fields
3. Count: CRUD ops, Query ops, Bulk ops, Validations
```

### Phase 2: Create Files (One-by-One)
Create each file, build, fix errors, then proceed:

```
Order:
1. repositories/[module].repository.ts
2. services/[module]-validation.service.ts
3. services/[module].service.ts (CRUD only)
4. services/[module]-query.service.ts
5. services/[module]-bulk.service.ts (if needed)
6. Update controller + module
7. Delete old service
```

### Phase 3: Verify
```
npm run build
```

---

## File Templates (Copy from Students)

| File | Reference |
|------|-----------|
| Repository | `src/modules/students/repositories/student.repository.ts` |
| Validation | `src/modules/students/services/student-validation.service.ts` |
| CRUD Service | `src/modules/students/services/student.service.ts` |
| Query Service | `src/modules/students/services/student-query.service.ts` |
| Bulk Service | `src/modules/students/services/student-bulk.service.ts` |

---

## Checklist (Mark as you go)

```
[ ] Repository created (Prisma queries + transactions)
[ ] Validation service (business rules)
[ ] CRUD service (create, update, delete, restore)
[ ] Query service (findAll, findOne + caching)
[ ] Bulk service (if >500 lines original)
[ ] Controller updated (inject new services)
[ ] Module updated (register providers)
[ ] Old service deleted
[ ] npm run build passes
[ ] Roadmap updated
```

---

## Key Patterns

### Repository Pattern
```typescript
// Always include transaction parameter
async create(data: CreateDto, tx?: PrismaTransaction): Promise<Entity> {
  const client = tx || this.prisma;
  return client.model.create({ data });
}
```

### Soft Delete Filter
```typescript
private baseWhere(schoolId: string): Prisma.ModelWhereInput {
  return { schoolId, isDeleted: false };
}
```

### Cache Pattern
```typescript
const cacheKey = `module:${schoolId}:list:${page}:${limit}`;
const cached = await this.cacheManager.get(cacheKey);
if (cached) return cached;
// ... fetch and cache
```

---

## Do NOT:
- Create ENTERPRISE_GRADE_SUMMARY.md (skip documentation files)
- Create Swagger decorator files (keep inline)
- Over-engineer simple modules (<300 lines)
- Read files repeatedly (read once, work from memory)

## DO:
- Use parallel tool calls when possible
- Fix errors immediately after each file
- Build after every 2-3 files
- Copy patterns from students module directly

---

## Size Guidelines

| Original Size | Action |
|--------------|--------|
| <300 lines | Minor refactor (just repository) |
| 300-600 lines | Standard (repo + 2-3 services) |
| 600-1000 lines | Full refactor (repo + 4 services) |
| >1000 lines | Full + bulk + statistics services |

---

## Quick Prisma Schema Check

Before starting, verify these fields exist:
```prisma
isDeleted    Boolean   @default(false)
deletedAt    DateTime?
deletedBy    String?
```

If missing, skip soft-delete features (don't modify schema).

---

## Example Minimal Prompt

For simple modules, just say:
```
Refactor [MODULE] like students module.
Files: repo, validation, crud-service, query-service.
Build after each file. Skip docs.
```
