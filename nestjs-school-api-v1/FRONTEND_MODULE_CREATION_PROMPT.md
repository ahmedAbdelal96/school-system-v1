# 🎯 Frontend Module Creation - School Management System

## 📋 Instructions for AI Agent

You are tasked with creating a **production-ready frontend module** for the School Management System. This is a multi-tenant SaaS platform supporting multiple user roles: Super Admin, School Admin, Teachers, Parents, and Students. Follow this structured approach to ensure consistency, quality, and best practices across all modules.

**Write the code as if you are a senior software developer**, following best practices for code quality, maintainability, performance, and scalability. Structure and organize the code clearly, using modern design principles and patterns where appropriate. Handle edge cases and errors properly, and add clear explanatory comments where helpful.

---

## 🏫 System Architecture Overview

### User Roles & Dashboards

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         SCHOOL MANAGEMENT SYSTEM                            │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  👑 SUPER ADMIN (/super-admin)                                              │
│  ├── Platform Management                                                    │
│  ├── Schools Management                                                     │
│  ├── Subscriptions                                                          │
│  └── System Analytics                                                       │
│                                                                             │
│  🏫 SCHOOL ADMIN (/[locale]/(school-admin))                                 │
│  ├── Dashboard & Analytics                                                  │
│  ├── Students Management                                                    │
│  ├── Teachers Management                                                    │
│  ├── Classes & Grades                                                       │
│  ├── Attendance Management                                                  │
│  ├── Academic (Subjects, Exams, Homework)                                   │
│  ├── Transport Management                                                   │
│  ├── Activities                                                             │
│  ├── Finance & Payments                                                     │
│  ├── Announcements                                                          │
│  └── Settings                                                               │
│                                                                             │
│  👨‍🏫 TEACHER (/[locale]/(teacher))                                          │
│  ├── My Classes                                                             │
│  ├── Attendance Recording                                                   │
│  ├── Grade Management                                                       │
│  ├── Homework Assignment                                                    │
│  ├── Student Progress                                                       │
│  └── Schedule                                                               │
│                                                                             │
│  👨‍👩‍👧 PARENT (/[locale]/(parent))                                             │
│  ├── Children Overview                                                      │
│  ├── Attendance Tracking                                                    │
│  ├── Grades & Progress                                                      │
│  ├── Homework Status                                                        │
│  ├── Bus Tracking                                                           │
│  ├── Payments                                                               │
│  ├── Messages                                                               │
│  └── Notifications                                                          │
│                                                                             │
│  👨‍🎓 STUDENT (/[locale]/(student))                                           │
│  ├── My Dashboard                                                           │
│  ├── My Schedule                                                            │
│  ├── My Grades                                                              │
│  ├── My Homework                                                            │
│  ├── My Attendance                                                          │
│  └── Activities                                                             │
│                                                                             │
│  📱 MOBILE API (React Native / Flutter)                                     │
│  ├── Parent App                                                             │
│  ├── Teacher App                                                            │
│  └── Student App                                                            │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## ⚠️ CRITICAL: Common Mistakes to Avoid

**READ THIS FIRST** before creating any module. These are real mistakes that have been made before:

### 🚫 Mistake 1: Translation Files Location & Keys

**❌ WRONG:**
- Creating translation files in `src/messages/` (this folder should NOT exist)
- Adding translation keys in English only and forgetting Arabic
- Using translation keys in code without verifying they exist in files

**✅ CORRECT:**
- **ALWAYS use:** `messages/ar/` and `messages/en/` (root level, NOT in src/)
- **ALWAYS add keys in BOTH languages simultaneously**
- **ALWAYS verify** all translation keys used in components exist in BOTH files

**Example Structure:**
```
school-dashboard/
  └── messages/
      ├── ar/
      │   ├── common.json
      │   ├── students.json
      │   ├── teachers.json
      │   ├── attendance.json
      │   └── ...
      └── en/
          ├── common.json
          ├── students.json
          ├── teachers.json
          ├── attendance.json
          └── ...
```

---

### 🚫 Mistake 2: Color System Violation

**❌ WRONG - Hardcoded Colors:**
```typescript
// ❌ NEVER use these:
className="text-gray-600 dark:text-gray-400"
className="bg-white dark:bg-gray-900"
className="border-gray-200 dark:border-gray-800"
```

**✅ CORRECT - Semantic Color Variables:**
```typescript
// ✅ ALWAYS use unified colors from globals.css:
className="text-text-primary"      // Main headings
className="text-text-secondary"    // Secondary text
className="text-text-muted"        // Light/muted text
className="bg-surface-primary"     // Main background
className="bg-surface-secondary"   // Card backgrounds
className="bg-surface-tertiary"    // Hover states
className="border-border-light"    // Borders
className="text-primary"           // Brand color (school theme)
```

**School-Specific Status Colors:**
```typescript
// Attendance Status
className="text-success-600 bg-success-100"    // Present
className="text-error-600 bg-error-100"        // Absent
className="text-warning-600 bg-warning-100"    // Late
className="text-blue-600 bg-blue-100"          // Excused

// Grade Status
className="text-success-600"                   // A, A+ (Excellent)
className="text-blue-600"                      // B, B+ (Good)
className="text-warning-600"                   // C, C+ (Average)
className="text-orange-600"                    // D (Below Average)
className="text-error-600"                     // F (Fail)

// Payment Status
className="text-success-600 bg-success-100"    // Paid
className="text-warning-600 bg-warning-100"    // Pending
className="text-error-600 bg-error-100"        // Overdue
className="text-blue-600 bg-blue-100"          // Partial
```

---

### 🚫 Mistake 3: Incorrect Data Field Names

**❌ WRONG - Assuming Field Names:**
```typescript
// ❌ Don't assume without checking API response:
student.name           // Wrong - might be user.fullName
student.class          // Wrong - might be classes.name
attendance.time        // Wrong - might be timestamp
```

**✅ CORRECT - Use Actual API Response:**
```typescript
// ✅ Check actual API response first:
student.users?.fullName        // Correct from API
student.classes?.name          // Correct from API
attendance.timestamp           // Correct from API

// ✅ Handle null/undefined:
student.users?.fullName || 'Unknown Student'
student.classes?.name || 'No Class Assigned'
```

**🔒 MANDATORY PROCESS:**
1. **READ the backend entity/DTO** before writing component code
2. **Copy exact field names** from the response
3. **Handle null cases** for optional relationships
4. **Test with real data** before considering complete

---

### 🚫 Mistake 4: Not Checking Backend Structure

**❌ WRONG:**
- Writing frontend code without reading backend DTOs
- Assuming API response structure

**✅ CORRECT:**
Before creating any module, ALWAYS check:
1. `nestjs-school-api-v1/src/modules/[module]/dto/` - Request/Response DTOs
2. `nestjs-school-api-v1/src/modules/[module]/entities/` - Entity structure
3. `nestjs-school-api-v1/src/modules/[module]/[module].controller.ts` - Endpoints

---

## ✅ Pre-Submission Checklist (MANDATORY)

Before considering ANY module complete, verify:

### Translations:
- [ ] Translation files created in `messages/ar/[module].json` ✅
- [ ] Translation files created in `messages/en/[module].json` ✅
- [ ] All keys exist in BOTH language files ✅
- [ ] No `src/messages/` folder exists ✅
- [ ] Tested in both Arabic and English languages ✅

### Color System:
- [ ] No hardcoded colors like `text-gray-600 dark:text-gray-400` ✅
- [ ] All text uses semantic colors (`text-text-primary`, etc.) ✅
- [ ] All backgrounds use semantic colors ✅
- [ ] Status colors use the school-specific palette ✅

### Data Handling:
- [ ] Verified actual API response structure from backend ✅
- [ ] Used exact field names from backend DTOs ✅
- [ ] Handled null/undefined cases ✅
- [ ] Tested with real backend data ✅

### User Experience:
- [ ] Toast notifications for all CRUD operations ✅
- [ ] Loading states with skeletons ✅
- [ ] Empty states with helpful messages ✅
- [ ] Error states with retry options ✅
- [ ] Mobile-responsive design ✅

---

## 🔍 Phase 1: Backend Analysis & Planning

### Step 1.1: Study Backend Module

Before writing ANY code, thoroughly analyze the backend module:

1. **Read Backend Code:**
   - **Controller:** `nestjs-school-api-v1/src/modules/[module-name]/[module-name].controller.ts`
     - Identify all endpoints (GET, POST, PATCH, DELETE)
     - Note route parameters, query params, and body structures
     - Check authorization guards and permissions
   - **Service:** `nestjs-school-api-v1/src/modules/[module-name]/services/*.service.ts`
     - Understand business logic
     - Identify relationships with other modules
   - **DTOs:** `nestjs-school-api-v1/src/modules/[module-name]/dto/`
     - Map all request and response structures
     - Note required vs optional fields
     - Identify validation rules
   - **Entities:** `nestjs-school-api-v1/src/modules/[module-name]/entities/`
     - Understand database schema
     - Identify relationships

2. **Create Feature Map:**
   Based on backend analysis, list:
   - **Pages needed:** List page, Create page, Edit page, Detail page, etc.
   - **Components needed:** Forms, tables, cards, modals, etc.
   - **API endpoints to implement:** Full CRUD or specific actions
   - **Permissions required:** Which roles can access what

### Step 1.2: Verify Existing Infrastructure

Check if the following are already implemented:

1. **Types:** `school-dashboard/src/types/[module-name].ts`
2. **API Client:** `school-dashboard/src/lib/api/[module-name].ts`
3. **React Query Hooks:** `school-dashboard/src/lib/api/hooks/use-[module-name].ts`

---

## 🏗️ Phase 2: Infrastructure Setup

### Step 2.1: Create Types

**File:** `school-dashboard/src/types/[module-name].ts`

```typescript
/**
 * [Module Name] Types
 * Based on backend DTOs from nestjs-school-api-v1/src/modules/[module-name]/dto/
 */

// Main entity type (matches backend entity with relations)
export interface [EntityName] {
  id: string;
  // ... all fields from backend entity
  createdAt: string;
  updatedAt: string;

  // Relations (optional, included based on query)
  school?: School;
  class?: Class;
  // ... other relations
}

// Request DTOs
export interface Create[EntityName]Dto {
  // ... required fields for creation
}

export interface Update[EntityName]Dto {
  // ... optional fields for update
}

// Query/Filter DTOs
export interface [EntityName]QueryDto {
  page?: number;
  limit?: number;
  search?: string;
  schoolId?: string;      // Multi-tenant filter
  classId?: string;
  status?: string;
  // ... other filters based on backend
}

// Response DTOs
export interface [EntityName]ListResponse {
  data: [EntityName][];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}
```

### Step 2.2: Create API Client

**File:** `school-dashboard/src/lib/api/[module-name].ts`

```typescript
/**
 * [Module Name] API Client
 * Endpoints from nestjs-school-api-v1/src/modules/[module-name]/[module-name].controller.ts
 */

import { httpClient } from './http-client';
import type {
  [EntityName],
  Create[EntityName]Dto,
  Update[EntityName]Dto,
  [EntityName]QueryDto,
  [EntityName]ListResponse
} from '@/types/[module-name]';

const BASE_URL = '/[module-route]';

export const [moduleName]Api = {
  // GET all with pagination and filters
  getAll: (params?: [EntityName]QueryDto) =>
    httpClient.get<[EntityName]ListResponse>(BASE_URL, { params }),

  // GET by ID
  getById: (id: string) =>
    httpClient.get<[EntityName]>(`${BASE_URL}/${id}`),

  // POST create
  create: (data: Create[EntityName]Dto) =>
    httpClient.post<[EntityName]>(BASE_URL, data),

  // PATCH update
  update: (id: string, data: Update[EntityName]Dto) =>
    httpClient.patch<[EntityName]>(`${BASE_URL}/${id}`, data),

  // DELETE (soft delete)
  delete: (id: string) =>
    httpClient.delete(`${BASE_URL}/${id}`),

  // Module-specific endpoints
  // ... add based on controller
};
```

### Step 2.3: Create React Query Hooks

**File:** `school-dashboard/src/lib/api/hooks/use-[module-name].ts`

```typescript
/**
 * [Module Name] React Query Hooks
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { [moduleName]Api } from '../[module-name]';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import type { [EntityName]QueryDto } from '@/types/[module-name]';

// Query Keys - Centralized for cache management
export const [moduleName]Keys = {
  all: ['[module-name]'] as const,
  lists: () => [...[moduleName]Keys.all, 'list'] as const,
  list: (filters: [EntityName]QueryDto) => [...[moduleName]Keys.lists(), filters] as const,
  details: () => [...[moduleName]Keys.all, 'detail'] as const,
  detail: (id: string) => [...[moduleName]Keys.details(), id] as const,
};

// ============================================================================
// QUERIES
// ============================================================================

/**
 * Fetch paginated list with filters
 */
export function use[EntityName]List(params?: [EntityName]QueryDto) {
  return useQuery({
    queryKey: [moduleName]Keys.list(params || {}),
    queryFn: () => [moduleName]Api.getAll(params),
  });
}

/**
 * Fetch single item by ID
 */
export function use[EntityName](id: string) {
  return useQuery({
    queryKey: [moduleName]Keys.detail(id),
    queryFn: () => [moduleName]Api.getById(id),
    enabled: !!id,
  });
}

// ============================================================================
// MUTATIONS
// ============================================================================

/**
 * Create new item
 */
export function useCreate[EntityName]() {
  const queryClient = useQueryClient();
  const t = useTranslations('[module-name]');

  return useMutation({
    mutationFn: [moduleName]Api.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [moduleName]Keys.lists() });
      toast.success(t('messages.createSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.createError'));
    },
  });
}

/**
 * Update existing item
 */
export function useUpdate[EntityName]() {
  const queryClient = useQueryClient();
  const t = useTranslations('[module-name]');

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Update[EntityName]Dto }) =>
      [moduleName]Api.update(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [moduleName]Keys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: [moduleName]Keys.lists() });
      toast.success(t('messages.updateSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.updateError'));
    },
  });
}

/**
 * Delete item
 */
export function useDelete[EntityName]() {
  const queryClient = useQueryClient();
  const t = useTranslations('[module-name]');

  return useMutation({
    mutationFn: [moduleName]Api.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [moduleName]Keys.lists() });
      toast.success(t('messages.deleteSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.deleteError'));
    },
  });
}
```

---

## 📁 Phase 3: Feature Folder Structure

Create organized folder structure:

```
src/
├── features/
│   └── [module-name]/
│       ├── components/
│       │   ├── [EntityName]Table.tsx           # DataTable with columns & actions
│       │   ├── [EntityName]Form.tsx            # Reusable form for create/edit
│       │   ├── [EntityName]Card.tsx            # Card display component
│       │   ├── [EntityName]Details.tsx         # Detailed view component
│       │   ├── [EntityName]Filters.tsx         # Filter/search component
│       │   ├── [EntityName]Stats.tsx           # Statistics cards
│       │   └── [EntityName]DeleteDialog.tsx    # Delete confirmation
│       ├── constants/
│       │   └── index.ts                        # Module constants (statuses, etc.)
│       └── utils/
│           ├── validation.ts                   # Zod schemas
│           └── helpers.ts                      # Module-specific helpers
│
├── app/
│   └── [locale]/
│       ├── (school-admin)/                     # School admin dashboard
│       │   └── [module-name]/
│       │       ├── page.tsx                    # List page
│       │       ├── new/page.tsx                # Create page
│       │       ├── [id]/page.tsx               # Details page
│       │       └── [id]/edit/page.tsx          # Edit page
│       │
│       ├── (teacher)/                          # Teacher dashboard
│       │   └── [module-name]/
│       │       └── ...
│       │
│       ├── (parent)/                           # Parent dashboard
│       │   └── [module-name]/
│       │       └── ...
│       │
│       └── (student)/                          # Student dashboard
│           └── [module-name]/
│               └── ...
│
└── messages/
    ├── ar/
    │   └── [module-name].json
    └── en/
        └── [module-name].json
```

---

## 📄 Phase 4: Create Pages (SSR with Metadata)

### Example: List Page (School Admin)

**File:** `src/app/[locale]/(school-admin)/[module-name]/page.tsx`

```typescript
import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { [EntityName]ListClient } from '@/features/[module-name]/components/[EntityName]ListClient';

// SEO Metadata
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('[module-name]');
  return {
    title: t('page.title'),
    description: t('page.description'),
  };
}

// Server Component - SSR Page
export default async function [EntityName]Page() {
  const t = await getTranslations('[module-name]');

  return (
    <div className="p-6 space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">
            {t('page.heading')}
          </h1>
          <p className="text-sm text-text-secondary mt-1">
            {t('page.description')}
          </p>
        </div>
      </div>

      {/* Client Component for interactivity */}
      <[EntityName]ListClient />
    </div>
  );
}
```

---

## 🧩 Phase 5: Build Components

### 5.1: DataTable Pattern (MANDATORY)

**🎯 ALWAYS use DataTable for list views**

**File:** `src/features/[module-name]/components/[EntityName]Table.tsx`

```typescript
'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { DataTable, ColumnDef } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { Eye, Pencil, Trash2 } from 'lucide-react';
import type { [EntityName] } from '@/types/[module-name]';
import { useDelete[EntityName] } from '@/lib/api/hooks/use-[module-name]';

interface [EntityName]TableProps {
  data: [EntityName][];
  loading?: boolean;
  pagination?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  onPageChange?: (page: number) => void;
}

export function [EntityName]Table({
  data,
  loading,
  pagination,
  onPageChange,
}: [EntityName]TableProps) {
  const t = useTranslations('[module-name]');
  const router = useRouter();
  const deleteMutation = useDelete[EntityName]();

  // Define table columns
  const columns = useMemo<ColumnDef<[EntityName]>[]>(
    () => [
      {
        key: 'name',
        header: t('table.name'),
        cell: (item) => (
          <div className="flex items-center gap-3">
            {item.avatar && (
              <img
                src={item.avatar}
                alt={item.name}
                className="w-10 h-10 rounded-full object-cover"
              />
            )}
            <div>
              <div className="font-medium text-text-primary">{item.nameAr}</div>
              <div className="text-sm text-text-muted">{item.nameEn}</div>
            </div>
          </div>
        ),
        sortable: true,
      },
      {
        key: 'status',
        header: t('table.status'),
        cell: (item) => (
          <Badge variant={item.isActive ? 'success' : 'secondary'}>
            {t(`status.${item.isActive ? 'active' : 'inactive'}`)}
          </Badge>
        ),
      },
      {
        key: 'createdAt',
        header: t('table.createdAt'),
        cell: (item) => new Date(item.createdAt).toLocaleDateString('ar-EG'),
        sortable: true,
      },
    ],
    [t]
  );

  // Define row actions
  const rowActions = useMemo(
    () => [
      {
        label: t('actions.view'),
        icon: Eye,
        onClick: (item: [EntityName]) => router.push(`/[module-name]/${item.id}`),
      },
      {
        label: t('actions.edit'),
        icon: Pencil,
        onClick: (item: [EntityName]) => router.push(`/[module-name]/${item.id}/edit`),
      },
      {
        label: t('actions.delete'),
        icon: Trash2,
        variant: 'destructive' as const,
        onClick: async (item: [EntityName]) => {
          if (confirm(t('delete.confirm'))) {
            await deleteMutation.mutateAsync(item.id);
          }
        },
      },
    ],
    [t, router, deleteMutation]
  );

  return (
    <DataTable
      data={data}
      columns={columns}
      loading={loading}
      emptyState={{
        title: t('table.empty'),
        description: t('table.emptyDescription'),
        action: {
          label: t('actions.addNew'),
          onClick: () => router.push('/[module-name]/new'),
        },
      }}
      pagination={
        pagination
          ? {
              currentPage: pagination.page,
              totalPages: pagination.totalPages,
              pageSize: pagination.limit,
              totalItems: pagination.total,
              onPageChange: onPageChange || (() => {}),
            }
          : undefined
      }
      rowActions={rowActions}
    />
  );
}
```

### 5.2: Form Pattern with Zod Validation

**File:** `src/features/[module-name]/utils/validation.ts`

```typescript
import { z } from 'zod';

export const create[EntityName]Schema = z.object({
  nameAr: z
    .string()
    .min(2, 'الاسم يجب أن يكون حرفين على الأقل')
    .max(100, 'الاسم طويل جداً'),
  nameEn: z
    .string()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name is too long')
    .optional(),
  email: z
    .string()
    .email('البريد الإلكتروني غير صحيح')
    .optional()
    .or(z.literal('')),
  phone: z
    .string()
    .regex(/^[0-9+\-\s()]+$/, 'رقم الهاتف غير صحيح')
    .optional()
    .or(z.literal('')),
  // ... add more fields based on DTO
});

export const update[EntityName]Schema = create[EntityName]Schema.partial();

export type Create[EntityName]FormData = z.infer<typeof create[EntityName]Schema>;
export type Update[EntityName]FormData = z.infer<typeof update[EntityName]Schema>;
```

**File:** `src/features/[module-name]/components/[EntityName]Form.tsx`

```typescript
'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useCreate[EntityName], useUpdate[EntityName] } from '@/lib/api/hooks/use-[module-name]';
import { create[EntityName]Schema, type Create[EntityName]FormData } from '../utils/validation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2 } from 'lucide-react';

interface [EntityName]FormProps {
  mode: 'create' | 'edit';
  initialData?: [EntityName];
}

export function [EntityName]Form({ mode, initialData }: [EntityName]FormProps) {
  const t = useTranslations('[module-name]');
  const router = useRouter();

  const createMutation = useCreate[EntityName]();
  const updateMutation = useUpdate[EntityName]();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Create[EntityName]FormData>({
    resolver: zodResolver(create[EntityName]Schema),
    defaultValues: initialData || {},
  });

  const onSubmit = async (data: Create[EntityName]FormData) => {
    try {
      if (mode === 'create') {
        await createMutation.mutateAsync(data);
      } else if (initialData?.id) {
        await updateMutation.mutateAsync({ id: initialData.id, data });
      }
      router.push('/[module-name]');
    } catch (error) {
      // Error handled by mutation hooks
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t(`form.${mode}.title`)}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Arabic Name */}
            <div className="space-y-2">
              <Label htmlFor="nameAr" required>
                {t('form.nameAr')}
              </Label>
              <Input
                id="nameAr"
                {...register('nameAr')}
                error={errors.nameAr?.message}
                placeholder={t('form.nameArPlaceholder')}
              />
            </div>

            {/* English Name */}
            <div className="space-y-2">
              <Label htmlFor="nameEn">
                {t('form.nameEn')}
              </Label>
              <Input
                id="nameEn"
                {...register('nameEn')}
                error={errors.nameEn?.message}
                placeholder={t('form.nameEnPlaceholder')}
              />
            </div>

            {/* Add more fields based on DTO */}
          </div>
        </CardContent>
      </Card>

      {/* Form Actions */}
      <div className="flex justify-end gap-4">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.back()}
          disabled={isPending}
        >
          {t('form.cancel')}
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          {mode === 'create' ? t('form.create') : t('form.update')}
        </Button>
      </div>
    </form>
  );
}
```

---

## 🔔 Phase 6: Toast Notifications

**CRITICAL:** Always use Sonner for toast notifications. NEVER use `alert()` or `console.log()`.

```typescript
import { toast } from 'sonner';

// ✅ Success
toast.success('تم حفظ البيانات بنجاح');

// ✅ Error
toast.error('فشل في حفظ البيانات');

// ✅ Loading
const loadingToast = toast.loading('جاري التحميل...');
// Later: toast.dismiss(loadingToast);

// ✅ With action
toast.success('تم الحذف', {
  action: {
    label: 'تراجع',
    onClick: () => handleUndo(),
  },
});
```

---

## 🌐 Phase 7: Translation Files

**File:** `messages/ar/[module-name].json`

```json
{
  "page": {
    "title": "إدارة [الكيان]",
    "description": "عرض وإدارة [الكيانات]",
    "heading": "[الكيانات]"
  },
  "table": {
    "name": "الاسم",
    "status": "الحالة",
    "createdAt": "تاريخ الإنشاء",
    "actions": "الإجراءات",
    "empty": "لا توجد بيانات",
    "emptyDescription": "لم يتم إضافة أي [كيانات] بعد"
  },
  "form": {
    "create": {
      "title": "إضافة [كيان] جديد"
    },
    "edit": {
      "title": "تعديل [الكيان]"
    },
    "nameAr": "الاسم بالعربية",
    "nameArPlaceholder": "أدخل الاسم بالعربية",
    "nameEn": "الاسم بالإنجليزية",
    "nameEnPlaceholder": "Enter name in English",
    "cancel": "إلغاء",
    "create": "إضافة",
    "update": "حفظ التغييرات"
  },
  "status": {
    "active": "نشط",
    "inactive": "غير نشط"
  },
  "actions": {
    "view": "عرض",
    "edit": "تعديل",
    "delete": "حذف",
    "addNew": "إضافة جديد"
  },
  "delete": {
    "confirm": "هل أنت متأكد من حذف هذا العنصر؟",
    "title": "تأكيد الحذف",
    "description": "لا يمكن التراجع عن هذا الإجراء"
  },
  "messages": {
    "createSuccess": "تم الإضافة بنجاح",
    "createError": "فشل في الإضافة",
    "updateSuccess": "تم التحديث بنجاح",
    "updateError": "فشل في التحديث",
    "deleteSuccess": "تم الحذف بنجاح",
    "deleteError": "فشل في الحذف"
  }
}
```

**File:** `messages/en/[module-name].json`

```json
{
  "page": {
    "title": "[Entity] Management",
    "description": "View and manage [entities]",
    "heading": "[Entities]"
  },
  "table": {
    "name": "Name",
    "status": "Status",
    "createdAt": "Created At",
    "actions": "Actions",
    "empty": "No data available",
    "emptyDescription": "No [entities] have been added yet"
  },
  "form": {
    "create": {
      "title": "Add New [Entity]"
    },
    "edit": {
      "title": "Edit [Entity]"
    },
    "nameAr": "Arabic Name",
    "nameArPlaceholder": "Enter Arabic name",
    "nameEn": "English Name",
    "nameEnPlaceholder": "Enter English name",
    "cancel": "Cancel",
    "create": "Add",
    "update": "Save Changes"
  },
  "status": {
    "active": "Active",
    "inactive": "Inactive"
  },
  "actions": {
    "view": "View",
    "edit": "Edit",
    "delete": "Delete",
    "addNew": "Add New"
  },
  "delete": {
    "confirm": "Are you sure you want to delete this item?",
    "title": "Confirm Deletion",
    "description": "This action cannot be undone"
  },
  "messages": {
    "createSuccess": "Created successfully",
    "createError": "Failed to create",
    "updateSuccess": "Updated successfully",
    "updateError": "Failed to update",
    "deleteSuccess": "Deleted successfully",
    "deleteError": "Failed to delete"
  }
}
```

---

## 🔒 Phase 8: Authorization & Permissions

### Role-Based Access

```typescript
// Page-level protection
import { CanAccess } from '@/components/auth/CanAccess';

<CanAccess
  permissions={['[module-name]:read']}
  roles={['school_admin', 'teacher']}
>
  {/* Protected content */}
</CanAccess>

// Action-level protection
<CanAccess permissions={['[module-name]:create']}>
  <Button>Add New</Button>
</CanAccess>

<CanAccess permissions={['[module-name]:delete']}>
  <Button variant="destructive">Delete</Button>
</CanAccess>
```

### Standard Permission Names

```typescript
// Format: [module]:[action]
'students:read'        // View students list/details
'students:create'      // Create new student
'students:update'      // Edit student
'students:delete'      // Delete student

// Special permissions
'attendance:record'    // Record attendance (teachers)
'grades:approve'       // Approve grades (admin)
'payments:process'     // Process payments
```

---

## ✅ Phase 9: Quality Checklist

### Code Quality:
- [ ] All TypeScript types are properly defined (no `any`)
- [ ] Error handling in all API calls
- [ ] Loading states for all async operations
- [ ] Form validation with Zod schemas
- [ ] Clean, readable code with helpful comments

### UX/UI:
- [ ] DataTable component used for all list views
- [ ] Semantic colors from globals.css
- [ ] Toast notifications for all operations
- [ ] Loading skeletons
- [ ] Empty states
- [ ] Error states with retry
- [ ] Mobile-responsive design
- [ ] RTL support for Arabic

### Functionality:
- [ ] All CRUD operations work correctly
- [ ] Permissions checked at page and action level
- [ ] API endpoints match backend exactly
- [ ] Field names match backend exactly
- [ ] Null/undefined cases handled
- [ ] React Query cache invalidation works
- [ ] Forms pre-populate in edit mode

### SEO & Performance:
- [ ] Pages have proper metadata
- [ ] Server Components where possible
- [ ] Client Components only for interactive parts
- [ ] Proper loading boundaries

### Translations:
- [ ] Files in `messages/ar/` and `messages/en/`
- [ ] All keys exist in BOTH files
- [ ] Tested in both languages
- [ ] No IntlError warnings

---

## 🎯 Final Prompt Template

**Use this exact prompt when creating a module:**

```
Create a complete frontend module for [MODULE_NAME] in the School Management System.

**⚠️ CRITICAL REMINDERS:**
1. ✅ Translation files in `messages/ar/` and `messages/en/` (NOT src/messages/)
2. ✅ Use ONLY semantic colors from globals.css
3. ✅ Use Sonner toast notifications (NO alert())
4. ✅ READ backend DTOs before writing code
5. ✅ Use exact field names from backend
6. ✅ Test in BOTH Arabic and English

**User Dashboard:** [school-admin / teacher / parent / student]

**Step 1: Backend Analysis**
- Read: nestjs-school-api-v1/src/modules/[module-name]/
- Study: controller, DTOs, entities, services
- Map: all endpoints and their request/response structures

**Step 2: Infrastructure**
- Create types in: src/types/[module-name].ts
- Create API client in: src/lib/api/[module-name].ts
- Create hooks in: src/lib/api/hooks/use-[module-name].ts

**Step 3: Components**
- Create feature folder: src/features/[module-name]/
- Use DataTable for lists
- Use Zod for validation
- Add proper loading/error states

**Step 4: Pages**
- Create pages in: src/app/[locale]/([dashboard])/[module-name]/
- Add SSR metadata
- Add CanAccess guards

**Step 5: Translations**
- Create: messages/ar/[module-name].json
- Create: messages/en/[module-name].json
- Add ALL keys in BOTH files

**Requirements:**
✅ Senior developer code quality
✅ Production-ready
✅ Scalable and maintainable
✅ Mobile-responsive
✅ RTL support
✅ Full error handling
✅ Complete CRUD operations

Write the code as if you are a senior software developer, following best practices for code quality, maintainability, performance, and scalability.
```

---

## 📚 School-Specific Component Patterns

### Attendance Card

```typescript
// Quick attendance status display
<AttendanceStatusBadge status="present" />  // ✅ حاضر
<AttendanceStatusBadge status="absent" />   // ❌ غائب
<AttendanceStatusBadge status="late" />     // ⏰ متأخر
<AttendanceStatusBadge status="excused" />  // 📝 مستأذن
```

### Grade Display

```typescript
// Grade with color coding
<GradeBadge grade="A+" percentage={95} />  // Excellent - Green
<GradeBadge grade="B" percentage={80} />   // Good - Blue
<GradeBadge grade="C" percentage={70} />   // Average - Yellow
<GradeBadge grade="F" percentage={40} />   // Fail - Red
```

### Student Card

```typescript
// Student info card with avatar
<StudentCard
  student={student}
  showClass
  showAttendance
  onClick={() => router.push(`/students/${student.id}`)}
/>
```

### Class Selector

```typescript
// Dropdown for selecting class
<ClassSelector
  value={selectedClassId}
  onChange={setSelectedClassId}
  gradeFilter={selectedGradeId}
/>
```

---

## 🚀 Ready to Start

When you receive the module name, follow this prompt systematically. Don't skip any phase. Take time to understand the backend before writing frontend code. Quality over speed!

**Remember:** This is a production school management system. Every detail matters for user experience, performance, and maintainability.
