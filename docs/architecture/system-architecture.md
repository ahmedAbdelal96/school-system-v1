# System Architecture

## Confirmed architecture

The system is a modular monolith with two deployable applications:

- **Backend:** NestJS 11, Express, Prisma 6, PostgreSQL-oriented schema, JWT authentication, Swagger, Redis/Bull queues, Socket.IO, file uploads, and centralized logging.
- **Frontend:** Next.js 16 App Router, React 19, TypeScript, TanStack Query, Axios, Zustand, next-intl, Tailwind, and Socket.IO client.
- **Database:** One Prisma schema with 100+ relational models. Business records are predominantly shared-schema and school-scoped using `schoolId`.

Backend composition is registered centrally in `src/app.module.ts`. The current module inventory is 56 backend Nest modules, 65 controllers, and 148 service files. The frontend has 51 feature areas, 184 App Router pages, and 115 API/type-related files under `src/lib/api`.

## Request pipeline

1. Nest application starts with configuration from `.env.local`/`.env`.
2. Helmet, proxy trust, static `/uploads`, validation, CORS, and `/api/v1` global prefix are configured in `src/main.ts`.
3. Global guards include throttling and database-driven rate limiting.
4. Auth module registers JWT, role, persona, permission, and school-scope guards globally.
5. Global interceptors establish tenant context, performance tracking, and business logging.
6. Controllers delegate to services/repositories, which use Prisma.

## Domain grouping

- Platform: auth, schools, users, roles, permissions, audit logs, rate limits, security, dashboard, counters.
- Academics: years, terms, calendar, grade levels, classes, subjects, class/teacher assignments, timetables, attendance, exams, grades, grading scales, homework, materials, notes, reports.
- People: students, teachers, parents.
- Engagement: announcements/events, activities, activity attendance, messaging, notifications, reports.
- Operations: uploads/storage, transport, library, medical, finance/fees, ledger, wallets, cafeteria, NFC/devices, reports.

## Architectural observations

The codebase is evolving toward smaller query/validation/statistics services in several modules, but older and newer styles coexist. Some modules have repositories and split services; others still keep most logic in one service. This is an implementation maturity gradient, not a stable architectural boundary.
