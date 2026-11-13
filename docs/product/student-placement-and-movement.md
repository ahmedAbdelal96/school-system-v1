# Student Placement and Movement Product Overview

## Functional Goals

Phase 7C delivers a fast, production-ready admin workspace for managing student section placement and class movements.

## Core Workflows

1. **Bulk Student Placement Workspace (`/admin/students/placement`)**:
   - Cascading filter selection: **Academic Year** → **Grade Level** → **Target Class Section**.
   - Pending unplaced students list with instant search by student name or admission number.
   - Class capacity indicator cards displaying occupied seats, maximum capacity, and remaining seats.
   - Smart multi-select: prevents selecting more students than available remaining seats.
   - Multi-step review and explicit confirmation step before submitting bulk placement.

2. **Individual Student Placement Panel (Student Profile)**:
   - Embedded directly in the student detail page (`/admin/students/:id`).
   - Displays academic year selector, current grade level, section name, placement status, class capacity, and complete movement history.
   - Supports 3 distinct placement actions:
     - **Assign**: Available when placement status is `pending`. Placed into selected section.
     - **Move**: Available when placement status is `assigned`. Moves student to a different class section in the same grade. Requires reason & in-year effective date.
     - **Remove**: Available when placement status is `assigned`. Detaches student from section and returns placement status to `pending`. Requires reason & in-year effective date.

## Design Principles

- **Cascading Context Isolation**: Changing academic year clears grade, class, selected students, and loaded capacity data. Changing grade clears class and selected students.
- **Capacity Safety**: Prevents overbooking class sections at both UI selection time and server execution time. Retains selection on capacity conflict for user recovery.
- **RTL & I18n Symmetry**: Full support for Arabic and English layouts with clear user-facing terminology.
