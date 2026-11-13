# ⚡ Quick Module Creation Prompts

## 📋 Purpose

Quick, copy-paste prompts for rapid module creation on both backend and frontend.

---

## 🎯 Backend Quick Prompt

```
Create a complete NestJS module for [MODULE_NAME]:

**Schema:**
[Paste Prisma schema here]

**Features:**
- CRUD operations with soft delete
- School-based access control
- Pagination, search, filtering
- Authorization: Superadmin (all schools), Admin (own school)
- Swagger documentation

**Custom Endpoints:**
[List any custom endpoints]

**Business Rules:**
[List any validation or business rules]

Follow our established patterns:
- @Auth() decorator for authorization
- @CurrentUser() for user context
- AppLoggerService for logging
- Transactions for multi-table operations
- Comprehensive error handling

File structure: DTOs, Entity, Service, Controller, Module
```

---
