# Academic Calendar Module (Phase 4 of Attendance & Calendar)

## Overview

The Academic Calendar Module provides comprehensive calendar management functionality for educational institutions. It handles academic years, terms, holidays, special events, and attendance constraints to ensure proper scheduling and attendance tracking throughout the school year.

## Features

### ✅ Academic Year Management

- **Academic Year Creation** - Define school years with start/end dates
- **Year-based Organization** - Group all events under specific academic years
- **Multi-year Support** - Handle multiple academic years simultaneously
- **Year Status Tracking** - Active, completed, or upcoming year status

### ✅ Event Management System

- **Multiple Event Types** - Holidays, exams, events, activities, meetings
- **Date Range Support** - Single-day and multi-day events
- **Recurring Events** - Weekly, monthly recurring event support
- **Event Customization** - Colors, descriptions, Arabic titles
- **Event Validation** - Prevent overlapping events where necessary

### ✅ Holiday & Vacation Tracking

- **Official Holidays** - National and religious holidays
- **School Vacations** - Term breaks and extended holidays
- **Holiday Impact** - Automatic attendance exemption for holidays
- **Holiday Duration** - Calculate total holiday days accurately

### ✅ Attendance Integration

- **Attendance Constraints** - Define when attendance is required
- **Holiday Exemptions** - Automatically exclude holidays from attendance calculations
- **Event-based Rules** - Special attendance rules for exams and events
- **Constraint Queries** - Get attendance requirements for date ranges

### ✅ Advanced Analytics

- **Calendar Statistics** - Event counts by type and month
- **Holiday Tracking** - Total holiday days and upcoming events
- **Event Distribution** - Monthly breakdown of calendar events
- **Academic Year Insights** - Comprehensive year-over-year analysis

## API Endpoints

| Method   | Endpoint                                    | Description                     |
| -------- | ------------------------------------------- | ------------------------------- |
| `POST`   | `/academic-calendar`                        | Create calendar event           |
| `GET`    | `/academic-calendar`                        | Get calendar events (paginated) |
| `GET`    | `/academic-calendar/:id`                    | Get single calendar event       |
| `GET`    | `/academic-calendar/stats/overview`         | Get calendar statistics         |
| `GET`    | `/academic-calendar/attendance/constraints` | Get attendance constraints      |
| `PATCH`  | `/academic-calendar/:id`                    | Update calendar event           |
| `DELETE` | `/academic-calendar/:id`                    | Delete calendar event           |

## Business Logic

### Event Type System

#### Holiday Events:

- **No Attendance Required** - Automatically exempt from attendance calculations
- **Duration Calculation** - Count total holiday days for reporting
- **Overlap Allowed** - Multiple holidays can overlap

#### Exam Events:

- **Attendance Required** - Special attendance tracking may apply
- **No Overlap** - Prevent scheduling conflicts with other exams
- **Priority Events** - High priority in calendar conflict resolution

#### Activity Events:

- **Optional Attendance** - May be tracked separately from regular attendance
- **Flexible Scheduling** - Can overlap with other activities
- **Integration Ready** - Links with activity attendance system

#### Meeting Events:

- **Administrative** - Staff meetings and professional development
- **Flexible Scheduling** - Can be scheduled alongside other events
- **Internal Tracking** - For school administration purposes

### Attendance Constraint Logic

1. **Holiday Detection** - Identify all holidays in date range
2. **Event Analysis** - Determine attendance impact for each event type
3. **Day Calculation** - Count active vs holiday days
4. **Constraint Mapping** - Create detailed attendance rules per day

### Validation Rules

- **Date Range Validation** - End date cannot be before start date
- **Event Overlap Prevention** - Non-holiday events cannot overlap
- **Academic Year Association** - Events linked to valid academic years
- **School Isolation** - All events scoped to user's school

## Integration Points

### Attendance System Integration

- **Holiday Exemptions** - Automatic exclusion from attendance calculations
- **Constraint Queries** - Real-time attendance requirement checking
- **Event Notifications** - Alert system for upcoming attendance-impacting events
- **Reporting Integration** - Enhanced attendance reports with calendar context

### Academic Year Integration

- **Year-based Filtering** - All calendar events filtered by academic year
- **Year Status** - Events respect academic year active/completed status
- **Multi-year Support** - Handle events across multiple academic years
- **Year Transitions** - Smooth handling of year-end transitions

### Activity System Integration

- **Activity Events** - Calendar events for scheduled activities
- **Attendance Linking** - Connect calendar events to activity attendance
- **Capacity Planning** - Calendar-based activity capacity management
- **Schedule Optimization** - Conflict-free activity scheduling

## Usage Examples

### Create Holiday Event

```typescript
POST /api/v1/academic-calendar
{
  "academicYearId": "year-uuid",
  "eventType": "Holiday",
  "title": "Eid al-Fitr Holiday",
  "titleAr": "عيد الفطر المبارك",
  "description": "Two-week holiday for Eid al-Fitr celebration",
  "startDate": "2024-04-10",
  "endDate": "2024-04-15",
  "color": "#FF5733"
}
```

### Get Calendar Events

```typescript
GET /api/v1/academic-calendar?academicYearId=year-uuid&eventType=Holiday&page=1&limit=10
// Returns paginated list of holiday events for the academic year
```

### Get Attendance Constraints

```typescript
GET /api/v1/academic-calendar/attendance/constraints?startDate=2024-01-01&endDate=2024-12-31&academicYearId=year-uuid
{
  "startDate": "2024-01-01",
  "endDate": "2024-12-31",
  "events": [
    {
      "date": "2024-04-10",
      "eventType": "Holiday",
      "title": "Eid al-Fitr Holiday",
      "attendanceImpact": "No attendance required - Holiday",
      "affectsAttendance": false
    }
  ],
  "totalActiveDays": 200,
  "totalHolidayDays": 25,
  "academicYearName": "2024-2025"
}
```

### Get Calendar Statistics

```typescript
GET /api/v1/academic-calendar/stats/overview?academicYearId=year-uuid
{
  "totalEvents": 45,
  "holidaysCount": 12,
  "examsCount": 8,
  "activitiesCount": 15,
  "meetingsCount": 10,
  "totalHolidayDays": 35,
  "upcomingEventsCount": 5,
  "monthlyBreakdown": {
    "2024-01": 3,
    "2024-02": 5,
    "2024-03": 2
  }
}
```

## Security & Permissions

### Role-based Access Control

- **Superadmin/Admin**: Full CRUD operations on all calendar events
- **Teachers**: Read-only access to calendar events, limited creation for activity events
- **Students/Parents**: Read-only access to relevant calendar events

### Data Isolation

- School-based data separation
- Academic year scoping
- User permission validation
- Audit logging for all operations

## Performance Considerations

### Database Optimization

- Indexed queries on date ranges and event types
- Efficient overlap detection algorithms
- Cached statistics for frequently accessed data
- Optimized bulk operations for large datasets

### API Design

- Pagination for large event lists
- Efficient date range filtering
- Minimal data transfer with selective field loading
- Rate limiting for bulk operations

## Future Enhancements

- **Calendar Sync** - Integration with Google Calendar, Outlook
- **Mobile Calendar** - Mobile app calendar views and notifications
- **Advanced Recurring** - Complex recurring patterns (e.g., "2nd Tuesday of month")
- **Calendar Sharing** - Share calendar events with parents/students
- **Event Reminders** - Automated email/SMS reminders for important events
- **Calendar Templates** - Pre-built calendar templates for new schools
- **Weather Integration** - Weather-based event adjustments (outdoor activities)

## Integration Examples

### Attendance System Integration

```typescript
// Before calculating attendance rate, check constraints
const constraints = await academicCalendarService.getAttendanceConstraints(
  semesterStart,
  semesterEnd,
  user,
  academicYearId,
);

// Calculate attendance excluding holidays
const totalActiveDays = constraints.totalActiveDays;
const studentAttendanceRate = (presentDays / totalActiveDays) * 100;
```

### Activity Scheduling Integration

```typescript
// Check for conflicts before scheduling activity
const conflictingEvents = await academicCalendarService.findAll(
  {
    date: activityDate,
    eventType: 'Activity',
  },
  user,
);

if (conflictingEvents.data.length > 0) {
  throw new ConflictException('Activity conflicts with existing calendar event');
}
```
