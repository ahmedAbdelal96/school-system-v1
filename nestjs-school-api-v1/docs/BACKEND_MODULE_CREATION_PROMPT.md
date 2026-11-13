# 🎯 Backend Module Creation Prompt (NestJS)

## 📋 Purpose

This is a comprehensive, reusable prompt template for creating a complete NestJS module following our project's best practices, patterns, and conventions.

---

## 🎨 Prompt Template

````
I need you to create a complete NestJS module for [MODULE_NAME] with the following requirements:

## 1️⃣ Module Overview
- **Entity Name**: [MODULE_NAME] (e.g., Teachers, Students, Subjects)
- **Description**: [Brief description of what this module handles]
- **Related Entities**: [List any related entities, e.g., User, School, Class]

## 2️⃣ Database Schema (Prisma)
Based on our existing schema, this module will work with the following model:

```prisma
model [ModelName] {
  // Paste the relevant Prisma schema here
}
````

## 3️⃣ Required Features

### CRUD Operations:

- [ ] Create (POST /)
- [ ] Get All with pagination, filtering, sorting (GET /)
- [ ] Get By ID (GET /:id)
- [ ] Update (PATCH /:id)
- [ ] Delete/Soft Delete (DELETE /:id)
- [ ] Restore (if soft delete) (PATCH /:id/restore)

### Advanced Features:

- [ ] Multi-school support (filter by schoolId)
- [ ] School-based access control
- [ ] Search functionality (if applicable)
- [ ] Relationship management (if applicable)
- [ ] Bulk operations (if needed)
- [ ] Custom business logic endpoints (specify below)

### Custom Endpoints (if any):

- [Endpoint 1]: [Description]
- [Endpoint 2]: [Description]

## 4️⃣ Technical Requirements

### Architecture Patterns:

✅ **Follow our established patterns:**

- Use `@Auth()` decorator for authorization
- Use `@CurrentUser()` decorator to get logged-in user
- Use `SchoolAccessGuard` for school-based access control
- Implement soft delete with `isDeleted` and `deletedAt` fields
- Use transactions for operations affecting multiple tables
- Include comprehensive error handling
- Add detailed Swagger documentation

### File Structure:

```
src/modules/[module-name]/
├── dto/
│   ├── create-[entity].dto.ts
│   ├── update-[entity].dto.ts
│   ├── query-[entity].dto.ts
│   └── index.ts
├── entities/
│   └── [entity].entity.ts
├── [module-name].controller.ts
├── [module-name].service.ts
└── [module-name].module.ts
```

### DTOs Requirements:

1. **CreateDto**: All required fields with validation decorators
2. **UpdateDto**: Partial of CreateDto
3. **QueryDto**: Pagination + filters + sorting
4. **Entity**: Response class with `@ApiProperty()` decorators

### Validation Rules:

- Use class-validator decorators (@IsString, @IsNotEmpty, etc.)
- Add custom validation for business rules
- Include Arabic error messages where applicable
- Validate relationships (e.g., schoolId exists)

### Authorization Rules:

- **Superadmin**: Full access to all schools
- **Admin/ITSupport**: Access to their school only
- **Other roles**: [Specify access rules]

## 5️⃣ Service Layer Requirements

### Methods to Implement:

```typescript
// Standard CRUD
create(dto, user);
findAll(query, user);
findOne(id);
update(id, dto);
remove(id); // Soft delete
restore(id) // If applicable
  // Custom methods
  [methodName](params); // Describe each custom method
```

### Business Logic:

- Validate unique constraints (e.g., unique name per school)
- Check relationships before delete (e.g., can't delete if has children)
- Handle transactions for complex operations
- Include detailed logging with AppLoggerService

## 6️⃣ Controller Requirements

### Decorators to Use:

- `@ApiTags('[ModuleName]')`
- `@ApiBearerAuth('JWT-auth')`
- `@Auth({ roles: [...], permissions: [...] })`
- `@ApiOperation()` with detailed descriptions
- `@ApiResponse()` for all status codes
- `@ApiQuery()` for query parameters
- `@ApiParam()` for path parameters

### Response Formats:

```typescript
// Single item
{
  id: string,
  [fields]...,
  createdAt: Date,
  updatedAt: Date
}

// List with pagination
{
  data: [items],
  meta: {
    total: number,
    page: number,
    limit: number,
    totalPages: number,
    hasNextPage: boolean,
    hasPreviousPage: boolean
  }
}
```

## 7️⃣ Testing Checklist

After implementation, ensure:

- [ ] All endpoints work correctly
- [ ] Authorization rules are enforced
- [ ] Pagination works as expected
- [ ] Filtering and sorting work
- [ ] Soft delete/restore works
- [ ] Relationships are validated
- [ ] Error handling covers edge cases
- [ ] Swagger documentation is complete

## 8️⃣ Integration Points

### Register Module:

- Add to `app.module.ts` imports
- Update `docs/NEXT_MODULES_ORDER.md`
- Create documentation in `docs/` folder

### Dependencies:

- PrismaService (always required)
- AppLoggerService (always required)
- [Other services]: [List any dependencies]

## 9️⃣ Documentation Requirements

Create the following docs:

1. `docs/[MODULE_NAME]_MODULE_IMPLEMENTATION.md`
   - Overview
   - API Endpoints
   - Request/Response examples
   - Business rules
2. `docs/[MODULE_NAME]_TESTING_GUIDE.md`
   - Test scenarios
   - Sample requests
   - Expected results

## 🔟 Additional Notes

### Specific Requirements:

[Add any module-specific requirements, validations, or business rules here]

### Edge Cases to Handle:

- [Edge case 1]
- [Edge case 2]

### Performance Considerations:

- Use appropriate indexes (check schema)
- Implement efficient queries
- Consider caching if needed

---

## ✅ Acceptance Criteria

The module is complete when:

1. ✅ All CRUD operations work
2. ✅ Authorization and access control work correctly
3. ✅ All validations pass
4. ✅ Swagger documentation is complete
5. ✅ Error handling covers all cases
6. ✅ Code follows project conventions
7. ✅ Logging is comprehensive
8. ✅ Documentation is created
9. ✅ Integration with other modules works
10. ✅ All tests pass

---

## 📝 Example Usage

To use this prompt, fill in the placeholders:

- Replace `[MODULE_NAME]` with your module name (e.g., "Subjects")
- Replace `[ModelName]` with the Prisma model name
- Fill in the Prisma schema section
- Specify custom endpoints and business logic
- Add any additional requirements

Then paste the filled prompt to the AI assistant.

```

---

## 🎯 Quick Start Templates

### Template 1: Simple CRUD Module
```

Create a NestJS module for [MODULE_NAME] with:

- Basic CRUD operations
- Soft delete support
- School-based access control
- Pagination and filtering
- Prisma model: [paste schema]

```

### Template 2: Module with Relationships
```

Create a NestJS module for [MODULE_NAME] with:

- CRUD operations
- Relationship with [ENTITY1], [ENTITY2]
- Custom endpoints for managing relationships
- Validation of foreign keys
- Prisma model: [paste schema]

```

### Template 3: Module with Complex Business Logic
```

Create a NestJS module for [MODULE_NAME] with:

- CRUD operations
- Complex business rules: [describe rules]
- Bulk operations
- Transaction management
- Custom validations
- Prisma model: [paste schema]

````

---

## 📚 Reference Examples

For reference, check these existing modules:
- **Simple CRUD**: `src/modules/academics/subjects/`
- **With Relationships**: `src/modules/people/teachers/`
- **Complex Logic**: `src/modules/academics/class-subjects/`
- **Multi-entity**: `src/modules/people/parents/`

---

## 🔧 Common Patterns

### 1. Authorization Pattern
```typescript
@Auth({ roles: ['Superadmin', 'Admin'], requireSchoolAccess: true })
````

### 2. Pagination Pattern

```typescript
const { page = 1, limit = 10, search, sortBy, sortOrder } = query;
```

### 3. Soft Delete Pattern

```typescript
where: {
  isDeleted: false,
  schoolId: user.schoolId
}
```

### 4. Transaction Pattern

```typescript
await this.prisma.$transaction(async (prisma) => {
  // operations
});
```

### 5. Error Handling Pattern

```typescript
try {
  // operation
} catch (error) {
  this.logger.error(`Error: ${error.message}`);
  throw new BadRequestException('User-friendly message');
}
```

---

**Last Updated**: November 3, 2025  
**Version**: 1.0  
**Maintained By**: AI Assistant (Claude Sonnet 4.5)
