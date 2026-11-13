# Student Placement Frontend Developer Guide

## Architecture

The student placement frontend consists of a dedicated bulk placement workspace and an individual placement feature component embedded in the student profile.

### File Structure

```
school-dashboard/
├── src/
│   ├── app/[locale]/admin/students/placement/
│   │   └── page.tsx                         # Bulk Placement Workspace Page
│   ├── features/students/components/placement/
│   │   ├── AcademicFilterHeader.tsx         # Cascading Academic Year & Grade Level Dropdowns
│   │   ├── ClassCapacityCard.tsx            # Class Capacity Indicator Card
│   │   ├── PlacementStatusBadge.tsx         # Placement Status Badge (Pending / Assigned)
│   │   ├── MovementHistoryTimeline.tsx      # Placement Movement History Timeline
│   │   ├── BulkPlacementReviewModal.tsx     # Bulk Placement Review Dialog
│   │   ├── IndividualPlacementModal.tsx     # Individual Assign / Move / Remove Modal
│   │   └── StudentPlacementPanel.tsx        # Student Profile Placement Feature Container
│   └── lib/api/
│       ├── student-placement.ts             # API Client for /student-placements/*
│       └── hooks/
│           └── use-student-placement.ts     # TanStack Query Hooks & Cache Invalidation
```

## API Endpoints Used

- `GET /student-placements/pending`
- `GET /student-placements/classes`
- `GET /student-placements/students/:studentId`
- `GET /student-placements/students/:studentId/history`
- `POST /student-placements/assign`
- `POST /student-placements/move`
- `POST /student-placements/remove`
- `POST /student-placements/bulk-assign`

## Query Keys & Invalidation Map

```typescript
export const placementQueryKeys = {
  all: ['student-placements'] as const,
  pending: (yearId?: string, gradeId?: string) => [...placementQueryKeys.all, 'pending', yearId, gradeId],
  classes: (yearId?: string, gradeId?: string) => [...placementQueryKeys.all, 'classes', yearId, gradeId],
  enrollment: (studentId?: string, yearId?: string) => [...placementQueryKeys.all, 'enrollment', studentId, yearId],
  history: (studentId?: string, yearId?: string) => [...placementQueryKeys.all, 'history', studentId, yearId],
};
```

Mutations automatically invalidate `pending`, `classes`, `enrollment`, `history`, and `students` query keys on success.
