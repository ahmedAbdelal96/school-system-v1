# School System V2 - Project Documentation

## 0) Key Planning & Architecture Docs
- **Master Product & Technical Roadmap (Single Source of Truth):** [`docs/product/master-roadmap.md`](docs/product/master-roadmap.md)
- **AI Agent Permanent Guidelines:** [`docs/development/agent-context.md`](docs/development/agent-context.md)
- **Frontend Design & Taste Guidance:** [`docs/development/FRONTEND_DESIGN_TASTE_GUIDANCE.md`](docs/development/FRONTEND_DESIGN_TASTE_GUIDANCE.md)
- **Documentation Hub Index:** [`docs/README.md`](docs/README.md)

## 1) Project Overview
This repository contains two connected applications:

1. `nestjs-school-api-v1`: backend API built with NestJS + Prisma + PostgreSQL.
2. `school-dashboard`: frontend dashboard built with Next.js.

Goal: manage school operations (auth, schools, users, classes, subjects, attendance, grades, exams, events, announcements, etc.) through a full-stack setup.

---

## 2) Repository Structure
```text
school-system-v2/
├─ nestjs-school-api-v1/   # Backend API
└─ school-dashboard/       # Frontend Dashboard
```

---

## 3) Backend (`nestjs-school-api-v1`)

### 3.1 Tech Stack
- NestJS 11
- Prisma ORM
- PostgreSQL
- JWT Authentication + RBAC
- Swagger (`/api/docs`)
- Redis support (optional)
- Bull/BullMQ queues

### 3.2 Main Source Layout
```text
src/
├─ modules/        # Domain-grouped backend modules
├─ config/         # Configuration
├─ database/       # Prisma + DB setup
├─ logger/         # Winston logger
├─ middleware/
└─ main.ts
```

`src/modules` is now the locked backend source of truth and is grouped by domain:
- `academics/` - academic calendar, years/terms, classes, subjects, attendance, attendance-reports, exams, grades, homework, timetables, grading-scales
- `people/` - students, teachers, parents
- `engagement/` - activities, activity-attendance, announcements-events, messaging, notifications
- `operations/` - transport, library, medicalRecords, storage, uploads
- `platform/` - auth, schools, users, roles, permissions, security, audit-logs, rate-limits, dashboard, counters

### 3.3 API Prefix and Docs
From `src/main.ts`:
- Global API prefix default: `api/v1`
- Swagger UI: `/api/docs`
- OpenAPI JSON: `/api-docs-json`

Important: full endpoints are typically like:
- `http://localhost:3000/api/v1/auth/login`

### 3.4 Prisma & Seed
- Prisma schema: `prisma/schema.prisma`
- Seed entrypoint: `prisma/seed.ts`
- Seed scripts also exist in `prisma/seed/simple-seed.ts`

### 3.5 Useful Backend Commands
Run inside `nestjs-school-api-v1`:

```bash
npm install
npm run start:dev
npm run build
npm run start:prod

npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
npm run db:seed
npm run db:reset

npm run test
npm run test:e2e
npm run lint
```

### 3.6 Docker (Backend Stack)
`docker-compose.yml` includes:
- PostgreSQL (5432)
- Redis (6379)
- API (3000)
- PgAdmin (5050)

Commands:
```bash
npm run docker:up
npm run docker:logs
npm run docker:down
```

---

## 4) Frontend (`school-dashboard`)

### 4.1 Tech Stack
- Next.js 16 (App Router)
- React 19
- TypeScript
- Tailwind CSS 4
- TanStack Query
- React Hook Form + Zod
- Socket.IO client

### 4.2 Main Source Layout
```text
src/
├─ app/            # App Router pages/routes
├─ components/     # UI components
├─ features/       # Feature modules
├─ lib/            # Shared utilities and API/auth helpers
├─ stores/         # Zustand stores
├─ providers/
└─ i18n/
```

### 4.3 Routing Snapshot (`src/app/[locale]`)
Current route groups include:
- `admin/` (main school dashboard area)
- `super-admin/` (platform-level area)
- `student/`
- `teacher/`
- `parent/`
- `driver/`
- `(full-width-pages)/(auth)/signin|signup|force-change-password`

Admin area currently contains pages like:
- `dashboard`, `students`, `teachers`, `classes`, `subjects`
- `academic-years`, `academic-calendar`, `activities`
- `attendance`-related pages, `grades`, `exams`, `homework`
- `announcements`, `events`, `timetables`, `transport`

### 4.4 API Integration (Frontend)
- API base is controlled by `NEXT_PUBLIC_API_URL`
- Referenced in:
  - `src/config/api.ts`
  - `src/lib/auth/constants.ts`

### 4.5 Useful Frontend Commands
Run inside `school-dashboard`:

```bash
npm install
npm run dev
npm run build
npm run start
npm run lint
npm run check:nav
```

---

## 5) Running Both Apps Locally

### Option A: Manual local run
1. Start backend DB/services (PostgreSQL, optional Redis).
2. Run backend:
```bash
cd nestjs-school-api-v1
npm install
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
npm run start:dev
```
3. Run frontend:
```bash
cd school-dashboard
npm install
npm run dev
```

### Option B: Backend via Docker + Frontend locally
1. In backend folder:
```bash
npm run docker:up
```
2. In frontend folder:
```bash
npm run dev
```

---

## 6) Environment Variables (Minimum)

### Backend
Set at least:
- `DATABASE_URL`
- `JWT_SECRET`
- `JWT_REFRESH_SECRET`
- `PORT` (commonly `3000`)
- `API_PREFIX` (if kept default, this is `api/v1`)
- Redis vars only if Redis is enabled

### Frontend
Set at least:
- `NEXT_PUBLIC_API_URL`

Recommended if backend uses default prefix:
- `NEXT_PUBLIC_API_URL=http://localhost:3000/api/v1`

---

## 7) Integration Notes (Important)
1. Ensure frontend API URL matches backend prefix (`api/v1` by default).
2. Ensure CORS allows dashboard origin.
3. Auth/login requests from dashboard should target the same backend base URL used by the rest of API calls.

---

## 8) Quick Health Checklist
- Backend runs successfully on the configured port.
- Frontend points to the correct backend base URL.
- Prisma client is generated after schema changes.
- Required migrations are applied before testing new modules.
- Seed data exists for testing protected flows.
- Swagger is reachable at `/api/docs`.
- Frontend build and navigation checks pass before merging major UI work.

