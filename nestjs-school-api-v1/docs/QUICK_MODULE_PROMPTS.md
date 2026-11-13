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

## 🎨 Frontend Quick Prompt

````
Create a complete Next.js module for [MODULE_NAME]:

**Entity Interface:**
```typescript
export interface [EntityName] {
  id: string;
  [fields]...
  createdAt: string;
  updatedAt: string;
}
````

**API Endpoint:** `/api/v1/[endpoint]`

**Pages Needed:**

- List page with table
- Create form page
- Edit form page
- Details view page

**Features:**

- CRUD operations
- Search and pagination
- Form validation
- Loading/error states
- Dark mode support
- Mobile responsive
- i18n (EN/AR)

Follow feature-first structure:

```
src/features/[module]/
  ├── components/     ([Module]Content, Table, Form, Details)
  ├── hooks/          (validation, custom hooks)
  ├── types/          (TypeScript interfaces)
  ├── api/            (API client)
  └── index.ts        (exports)
```

Use TanStack Query for data fetching.

```

---

## 🚀 Super Quick Prompts

### Backend One-Liner:
```

Create NestJS module for [MODULE] with CRUD, soft delete, school access control, pagination. Schema: [paste]

```

### Frontend One-Liner:
```

Create Next.js module for [MODULE] with list/create/edit/view pages, table, form, validation, dark mode. API: /api/v1/[endpoint]

```

---

## 📝 Fill-in Templates

### Backend Template:
```

Module: [NAME]
Schema: [PASTE]
Access: Superadmin (all), Admin (own school)
Custom: [LIST ENDPOINTS]
Rules: [LIST VALIDATIONS]

```

### Frontend Template:
```

Module: [NAME]
Entity: [INTERFACE]
API: [ENDPOINT]
Pages: list, create, edit, view
Custom: [SPECIAL FEATURES]

```

---

**Last Updated**: November 3, 2025

```
