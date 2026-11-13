# Student Placement Business Workflows

## Workflow 1: Bulk Section Allocation

1. Administrator navigates to **Student Class Placement** (`/admin/students/placement`).
2. Selects an active **Academic Year** and **Grade Level**.
3. System loads pending unplaced students (`placementStatus = "pending"`) and available classes with live occupancy counters (`GET /student-placements/pending` & `GET /student-placements/classes`).
4. Administrator selects one **Target Class**.
5. Administrator selects pending students using checkboxes (constrained by target class remaining seats).
6. Administrator clicks **Review & Confirm Placement**.
7. System displays review modal showing target section name, occupancy before & after placement, selected student list, effective date, and optional reason.
8. Administrator confirms bulk placement (`POST /student-placements/bulk-assign`).
9. System invalidates queries (`pending`, `classes`, `enrollment`, `history`), clears selection, and refreshes capacity counts.

## Workflow 2: Individual Student Movement & Removal

1. Administrator views a student profile (`/admin/students/:id`).
2. System loads student placement panel and movement history (`GET /student-placements/students/:id` & `GET /student-placements/students/:id/history`).
3. Administrator chooses an action:
   - **Assign**: Selects target section, confirms placement (`POST /student-placements/assign`).
   - **Move**: Selects a different target section, provides required reason and in-year effective date, confirms movement (`POST /student-placements/move`).
   - **Remove**: Confirms detachment, provides required reason and in-year effective date (`POST /student-placements/remove`). Student placement status returns to `pending`.
4. System invalidates queries and updates student profile instantly.
