# Grades Module - Quick Start Guide

## 🚀 Getting Started

### Prerequisites

- Running NestJS server on `http://localhost:3000`
- Valid JWT token for authentication
- Access to school data (students, subjects, classes, etc.)

### Authentication

```bash
# Login to get access token
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"password123"}'
```

## 📋 Quick API Reference

### Create Grade

```bash
curl -X POST http://localhost:3000/grades \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "studentId": "student-uuid",
    "subjectId": "subject-uuid",
    "classId": "class-uuid",
    "academicYearId": "year-uuid",
    "teacherId": "teacher-uuid",
    "gradeType": "Midterm",
    "score": 85,
    "gradingScaleId": "scale-uuid"
  }'
```

### Get Student Grades

```bash
curl -X GET "http://localhost:3000/grades?studentId=student-uuid&page=1&limit=10" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Student Performance Analytics

```bash
curl -X GET "http://localhost:3000/grades/student/aggregation?studentId=student-uuid&academicYearId=year-uuid" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Generate Transcript

```bash
curl -X GET "http://localhost:3000/grades/transcript/student-uuid/year-uuid" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

## 🔧 Common Use Cases

### 1. Record Exam Grades

```javascript
const gradeData = {
  studentId: student.id,
  subjectId: subject.id,
  classId: class.id,
  academicYearId: academicYear.id,
  teacherId: teacher.id,
  examId: exam.id,
  gradeType: "Final Exam",
  score: 92,
  gradingScaleId: gradingScale.id
};

const response = await fetch('/api/grades', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  },
  body: JSON.stringify(gradeData)
});
```

### 2. Bulk Grade Entry

```javascript
const bulkGrades = {
  grades: students.map(student => ({
    studentId: student.id,
    subjectId: subject.id,
    classId: class.id,
    academicYearId: academicYear.id,
    teacherId: teacher.id,
    gradeType: "Quiz 1",
    score: Math.floor(Math.random() * 40) + 60 // Random score 60-100
  }))
};

const response = await fetch('/api/grades/bulk', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  },
  body: JSON.stringify(bulkGrades)
});
```

### 3. Class Performance Dashboard

```javascript
// Get class statistics
const classStats = await fetch(
  `/api/grades/class/aggregation?classId=${classId}&academicYearId=${yearId}`,
  {
    headers: { Authorization: `Bearer ${token}` },
  },
);

// Get grade distribution
const gradeStats = await fetch(
  `/api/grades/statistics?classId=${classId}&academicYearId=${yearId}`,
  {
    headers: { Authorization: `Bearer ${token}` },
  },
);
```

### 4. Student Progress Report

```javascript
// Get student performance
const studentPerformance = await fetch(
  `/api/grades/student/aggregation?studentId=${studentId}&academicYearId=${yearId}`,
  {
    headers: { Authorization: `Bearer ${token}` },
  },
);

// Generate academic transcript
const transcript = await fetch(`/api/grades/transcript/${studentId}/${yearId}`, {
  headers: { Authorization: `Bearer ${token}` },
});
```

## 📊 Data Flow

### Grade Creation Process

1. **Validation** - Check all required entities exist
2. **School Access** - Verify user has access to student's school
3. **GPA Calculation** - Auto-calculate if grading scale provided
4. **Database Save** - Store grade with audit logging
5. **Response** - Return complete grade data

### GPA Calculation Flow

```
Score Input → Grading Scale Lookup → Range Match → GPA Assignment
     ↓              ↓                    ↓            ↓
   85.5    →   Scale Items     →   80-89 range  →   B+ (3.5)
```

## 🔍 Testing with Postman

1. **Import Collection**: `grades-api.postman_collection.json`
2. **Import Environment**: `grades-api.postman_environment.json`
3. **Set Variables**: Update UUIDs with your test data
4. **Run Tests**: Execute collection with automated tests

### Environment Variables to Set:

- `student_id`: Valid student UUID
- `subject_id`: Valid subject UUID
- `class_id`: Valid class UUID
- `teacher_id`: Valid teacher UUID
- `academic_year_id`: Valid academic year UUID
- `grading_scale_id`: Valid grading scale UUID (optional)

## ⚠️ Important Notes

### Uniqueness Constraint

Grades must be unique per: `studentId + subjectId + academicYearId + gradeType`

### Score Validation

- Score must be: `0 ≤ score ≤ maxScore` (default maxScore = 100)
- GPA typically ranges: `0.0 ≤ gpaValue ≤ 4.0`

### Permissions Required

- `grades:create` - Create grades
- `grades:read` - View grades and analytics
- `grades:update` - Update grades
- `grades:delete` - Delete grades

### School Access Control

Users can only access grades for students in their assigned school.

## 🐛 Troubleshooting

### Common Issues

**"Student not found"**

- Verify `studentId` exists and user has school access

**"GPA is null"**

- Either provide `gradingScaleId` or set `gpaValue` manually

**"Grade type already exists"**

- Each student can only have one grade per type per subject per year

**"Access denied"**

- Check user permissions and school access rights

### Debug Steps

1. **Check Authentication**: Verify JWT token is valid
2. **Verify Permissions**: Ensure user has required permissions
3. **Validate UUIDs**: Confirm all referenced entities exist
4. **Check School Access**: Verify user can access the student's school
5. **Review Logs**: Check server logs for detailed error information

## 📚 Full Documentation

- **[Complete API Docs](./GRADES_API_DOCUMENTATION.md)** - Detailed endpoint documentation
- **[Postman Collection](./grades-api.postman_collection.json)** - API testing collection
- **[Database Schema](../../prisma/schema.prisma)** - Grades table structure
- **[Module README](./README.md)** - Implementation details

## 🎯 Next Steps

1. **Set up test data** in your database
2. **Import Postman collection** for testing
3. **Integrate with frontend** application
4. **Configure grading scales** for GPA calculation
5. **Set up automated testing** in CI/CD pipeline

---

_Quick Start Guide - Grades Module API_
