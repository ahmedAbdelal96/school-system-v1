# Grading Scales Module - Complete Guide

## Overview

The Grading Scales module provides a comprehensive system for managing academic grading scales across schools. It supports:

- **Multi-language support** (English and Arabic)
- **Flexible grading systems** (Letter grades, percentages, GPA)
- **Score range validation** to prevent overlaps or gaps
- **Default scale management** per school
- **GPA calculation** for grade items
- **Grade calculation** based on numeric scores

---

## Features

### 1. **Grading Scale Management**

- Create, update, and delete grading scales
- Set default scale for each school
- Multi-language support (name, description in English and Arabic)
- List all scales with pagination and filtering

### 2. **Grade Item Management**

- Add grade items to scales (e.g., A+, B, C, etc.)
- Define score ranges (min/max) for each grade
- Set GPA values for each grade
- Mark grades as passing/failing
- Reorder grade items
- Validate score ranges to prevent overlaps or gaps

### 3. **Grade Calculation**

- Calculate grade based on numeric score
- Automatic GPA retrieval
- Multi-language grade output

### 4. **Validation & Security**

- **Score range validation**: Ensures no overlaps or gaps between grade items
- **School-based access control**: Users can only access scales in their school
- **Role-based authorization**: Different permissions for Superadmin, Admin, and Teachers

---

## Database Schema

### GradingScales Table

| Field           | Type        | Description                           |
| --------------- | ----------- | ------------------------------------- |
| `id`            | UUID        | Primary key                           |
| `schoolId`      | UUID        | Foreign key to Schools                |
| `name`          | String(100) | Scale name (e.g., "Standard Grading") |
| `nameAr`        | String(100) | Arabic name                           |
| `description`   | Text        | Scale description                     |
| `descriptionAr` | Text        | Arabic description                    |
| `isDefault`     | Boolean     | Whether this is the default scale     |
| `createdAt`     | DateTime    | Creation timestamp                    |
| `updatedAt`     | DateTime    | Last update timestamp                 |

### GradingScaleItems Table

| Field            | Type         | Description                        |
| ---------------- | ------------ | ---------------------------------- |
| `id`             | UUID         | Primary key                        |
| `gradingScaleId` | UUID         | Foreign key to GradingScales       |
| `schoolId`       | UUID         | Foreign key to Schools             |
| `grade`          | String(20)   | Grade label (e.g., "A+", "90-100") |
| `gradeAr`        | String(20)   | Arabic grade label                 |
| `minScore`       | Decimal(5,2) | Minimum score (inclusive)          |
| `maxScore`       | Decimal(5,2) | Maximum score (inclusive)          |
| `gpaValue`       | Decimal(3,2) | GPA value (e.g., 4.0, 3.7)         |
| `description`    | String(200)  | Grade description                  |
| `descriptionAr`  | String(200)  | Arabic description                 |
| `passingGrade`   | Boolean      | Whether this grade is passing      |
| `order`          | Int          | Display order (0-based)            |
| `createdAt`      | DateTime     | Creation timestamp                 |
| `updatedAt`      | DateTime     | Last update timestamp              |

### Grades Table (Enhanced)

The `Grades` table now includes a `gradingScaleId` field to link student grades to specific grading scales:

```prisma
model Grades {
  id             String         @id @default(uuid())
  schoolId       String?        @db.Uuid
  studentId      String?        @db.Uuid
  subjectId      String?        @db.Uuid
  academicYearId String?        @db.Uuid
  teacherId      String?        @db.Uuid
  gradingScaleId String?        @db.Uuid  // 👈 NEW FIELD
  examType       String?        @db.VarChar(50)
  score          Decimal?       @db.Decimal(5, 2)
  gradeLabel     String?        @db.VarChar(10)
  remarks        String?
  createdAt      DateTime?      @default(now())
  updatedAt      DateTime?      @updatedAt
  // ... relations
  gradingScales  GradingScales? @relation(fields: [gradingScaleId], references: [id])
}
```

---

## API Endpoints

### Base URL

```
/api/v1/grading-scales
```

### Authentication

All endpoints require JWT authentication (`@ApiBearerAuth('JWT-auth')`)

---

### 1. **Create Grading Scale**

```http
POST /api/v1/grading-scales
```

**Request Body:**

```json
{
  "name": "Standard Grading System",
  "nameAr": "نظام التقييم القياسي",
  "description": "Standard A-F grading system",
  "descriptionAr": "نظام التقييم القياسي من A إلى F",
  "schoolId": "uuid-here",
  "isDefault": true,
  "grades": [
    {
      "grade": "A+",
      "gradeAr": "أ+",
      "minScore": 95,
      "maxScore": 100,
      "gpaValue": 4.0,
      "description": "Excellent",
      "descriptionAr": "ممتاز",
      "passingGrade": true,
      "order": 0
    },
    {
      "grade": "A",
      "gradeAr": "أ",
      "minScore": 90,
      "maxScore": 94.99,
      "gpaValue": 3.7,
      "description": "Very Good",
      "descriptionAr": "جيد جداً",
      "passingGrade": true,
      "order": 1
    }
  ]
}
```

**Response:** `201 Created`

```json
{
  "id": "uuid-here",
  "schoolId": "uuid-here",
  "name": "Standard Grading System",
  "nameAr": "نظام التقييم القياسي",
  "description": "Standard A-F grading system",
  "descriptionAr": "نظام التقييم القياسي من A إلى F",
  "isDefault": true,
  "grades": [
    {
      "id": "uuid-here",
      "grade": "A+",
      "gradeAr": "أ+",
      "minScore": 95,
      "maxScore": 100,
      "gpaValue": 4.0,
      "description": "Excellent",
      "descriptionAr": "ممتاز",
      "passingGrade": true,
      "order": 0
    }
  ],
  "gradesCount": 2,
  "createdAt": "2025-11-10T18:00:00.000Z",
  "updatedAt": "2025-11-10T18:00:00.000Z"
}
```

**Authorization:** `Superadmin`, `Admin`

---

### 2. **Get All Grading Scales**

```http
GET /api/v1/grading-scales?page=1&limit=10&schoolId=uuid-here&search=Standard&includeGrades=true
```

**Query Parameters:**

- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 10)
- `schoolId` (optional): Filter by school
- `search` (optional): Search in name/nameAr
- `includeGrades` (optional): Include grade items (default: false)

**Response:** `200 OK`

```json
{
  "scales": [
    {
      "id": "uuid-here",
      "name": "Standard Grading System",
      "nameAr": "نظام التقييم القياسي",
      "isDefault": true,
      "gradesCount": 5,
      "grades": [
        {
          "id": "uuid-here",
          "grade": "A+",
          "minScore": 95,
          "maxScore": 100,
          "gpaValue": 4.0
        }
      ]
    }
  ],
  "meta": {
    "total": 1,
    "page": 1,
    "limit": 10,
    "totalPages": 1
  }
}
```

**Authorization:** `Superadmin`, `Admin`, `Teacher`

---

### 3. **Get Grading Scale by ID**

```http
GET /api/v1/grading-scales/:id
```

**Response:** `200 OK`

```json
{
  "id": "uuid-here",
  "name": "Standard Grading System",
  "grades": [
    {
      "id": "uuid-here",
      "grade": "A+",
      "gradeAr": "أ+",
      "minScore": 95,
      "maxScore": 100,
      "gpaValue": 4.0,
      "passingGrade": true
    }
  ],
  "gradesCount": 5
}
```

**Authorization:** `Superadmin`, `Admin`, `Teacher`

---

### 4. **Update Grading Scale**

```http
PATCH /api/v1/grading-scales/:id
```

**Request Body:**

```json
{
  "name": "Updated Grading System",
  "description": "Updated description",
  "isDefault": false
}
```

**Response:** `200 OK`

**Authorization:** `Superadmin`, `Admin`

---

### 5. **Delete Grading Scale**

```http
DELETE /api/v1/grading-scales/:id
```

**Response:** `200 OK`

```json
{
  "message": "Grading scale deleted successfully"
}
```

**Notes:**

- Cannot delete if scale is referenced by grades
- Cannot delete if it's the only scale in the school

**Authorization:** `Superadmin`, `Admin`

---

### 6. **Set Default Grading Scale**

```http
PATCH /api/v1/grading-scales/:id/set-default
```

**Response:** `200 OK`

```json
{
  "id": "uuid-here",
  "isDefault": true,
  "message": "Grading scale set as default successfully"
}
```

**Notes:**

- Automatically unsets previous default scale
- Only one default scale per school

**Authorization:** `Superadmin`, `Admin`

---

### 7. **Add Grade Item to Scale**

```http
POST /api/v1/grading-scales/:scaleId/grades
```

**Request Body:**

```json
{
  "grade": "B+",
  "gradeAr": "ب+",
  "minScore": 85,
  "maxScore": 89.99,
  "gpaValue": 3.3,
  "description": "Good",
  "descriptionAr": "جيد",
  "passingGrade": true,
  "order": 2
}
```

**Response:** `201 Created`

**Authorization:** `Superadmin`, `Admin`

---

### 8. **Update Grade Item**

```http
PATCH /api/v1/grading-scales/:scaleId/grades/:gradeId
```

**Request Body:**

```json
{
  "minScore": 85,
  "maxScore": 90,
  "gpaValue": 3.5
}
```

**Response:** `200 OK`

**Authorization:** `Superadmin`, `Admin`

---

### 9. **Remove Grade Item**

```http
DELETE /api/v1/grading-scales/:scaleId/grades/:gradeId
```

**Response:** `200 OK`

```json
{
  "message": "Grade item removed successfully"
}
```

**Authorization:** `Superadmin`, `Admin`

---

### 10. **Calculate Grade for Score**

```http
POST /api/v1/grading-scales/:scaleId/calculate
```

**Request Body:**

```json
{
  "score": 92.5
}
```

**Response:** `200 OK`

```json
{
  "grade": "A",
  "gradeAr": "أ",
  "gpaValue": 3.7,
  "passing": true,
  "score": 92.5,
  "description": "Very Good",
  "descriptionAr": "جيد جداً"
}
```

**Authorization:** `Superadmin`, `Admin`, `Teacher`

---

### 11. **Get Default Grading Scale for School**

```http
GET /api/v1/grading-scales/school/:schoolId/default
```

**Response:** `200 OK` (Returns full grading scale with grades)

**Authorization:** `Superadmin`, `Admin`, `Teacher`

---

## Score Range Validation

The module includes built-in validation to ensure grading scales are logically consistent:

### Validation Rules

1. **No Overlaps**: Score ranges cannot overlap

   ```javascript
   // ❌ Invalid
   { grade: "A", minScore: 90, maxScore: 100 }
   { grade: "B", minScore: 85, maxScore: 95 }  // Overlaps with A

   // ✅ Valid
   { grade: "A", minScore: 90, maxScore: 100 }
   { grade: "B", minScore: 80, maxScore: 89.99 }
   ```

2. **No Gaps**: Score ranges should be continuous (warning only)

   ```javascript
   // ⚠️ Warning
   { grade: "A", minScore: 90, maxScore: 100 }
   { grade: "B", minScore: 70, maxScore: 85 }  // Gap between 85-90
   ```

3. **Valid Ranges**: Min score must be less than max score
   ```javascript
   // ❌ Invalid
   { grade: "A", minScore: 100, maxScore: 90 }
   ```

### Validation Error Response

```json
{
  "statusCode": 400,
  "message": "Score ranges overlap: A (90-100) overlaps with B (85-95)",
  "error": "Bad Request"
}
```

---

## Usage Examples

### Example 1: Create Standard Letter Grade System

```typescript
const standardScale = {
  name: 'Standard Letter Grades',
  nameAr: 'نظام الدرجات الحرفية القياسي',
  description: 'Traditional A-F letter grading system',
  schoolId: 'school-uuid',
  isDefault: true,
  grades: [
    {
      grade: 'A+',
      gradeAr: 'أ+',
      minScore: 95,
      maxScore: 100,
      gpaValue: 4.0,
      passingGrade: true,
      order: 0,
    },
    {
      grade: 'A',
      gradeAr: 'أ',
      minScore: 90,
      maxScore: 94.99,
      gpaValue: 3.7,
      passingGrade: true,
      order: 1,
    },
    {
      grade: 'B+',
      gradeAr: 'ب+',
      minScore: 85,
      maxScore: 89.99,
      gpaValue: 3.3,
      passingGrade: true,
      order: 2,
    },
    {
      grade: 'B',
      gradeAr: 'ب',
      minScore: 80,
      maxScore: 84.99,
      gpaValue: 3.0,
      passingGrade: true,
      order: 3,
    },
    {
      grade: 'C+',
      gradeAr: 'ج+',
      minScore: 75,
      maxScore: 79.99,
      gpaValue: 2.3,
      passingGrade: true,
      order: 4,
    },
    {
      grade: 'C',
      gradeAr: 'ج',
      minScore: 70,
      maxScore: 74.99,
      gpaValue: 2.0,
      passingGrade: true,
      order: 5,
    },
    {
      grade: 'D',
      gradeAr: 'د',
      minScore: 60,
      maxScore: 69.99,
      gpaValue: 1.0,
      passingGrade: true,
      order: 6,
    },
    {
      grade: 'F',
      gradeAr: 'ر',
      minScore: 0,
      maxScore: 59.99,
      gpaValue: 0.0,
      passingGrade: false,
      order: 7,
    },
  ],
};
```

### Example 2: Create Percentage-Based System

```typescript
const percentageScale = {
  name: 'Percentage Grading',
  nameAr: 'نظام النسب المئوية',
  description: 'Simple percentage-based grading',
  schoolId: 'school-uuid',
  isDefault: false,
  grades: [
    {
      grade: '90-100%',
      gradeAr: '٩٠-١٠٠٪',
      minScore: 90,
      maxScore: 100,
      gpaValue: 4.0,
      passingGrade: true,
      order: 0,
    },
    {
      grade: '80-89%',
      gradeAr: '٨٠-٨٩٪',
      minScore: 80,
      maxScore: 89.99,
      gpaValue: 3.0,
      passingGrade: true,
      order: 1,
    },
    {
      grade: '70-79%',
      gradeAr: '٧٠-٧٩٪',
      minScore: 70,
      maxScore: 79.99,
      gpaValue: 2.0,
      passingGrade: true,
      order: 2,
    },
    {
      grade: '60-69%',
      gradeAr: '٦٠-٦٩٪',
      minScore: 60,
      maxScore: 69.99,
      gpaValue: 1.0,
      passingGrade: true,
      order: 3,
    },
    {
      grade: '0-59%',
      gradeAr: '٠-٥٩٪',
      minScore: 0,
      maxScore: 59.99,
      gpaValue: 0.0,
      passingGrade: false,
      order: 4,
    },
  ],
};
```

### Example 3: Calculate Grade in Service

```typescript
import { GradingScalesService } from './grading-scales.service';

// In your grades service
async recordGrade(data: CreateGradeDto) {
  // 1. Get grading scale
  const scale = await this.gradingScalesService.getDefaultForSchool(data.schoolId);

  // 2. Calculate grade
  const gradeResult = await this.gradingScalesService.calculateGrade(scale.id, {
    score: data.score
  });

  // 3. Save grade with calculated values
  return await this.prisma.grades.create({
    data: {
      ...data,
      gradingScaleId: scale.id,
      gradeLabel: gradeResult.grade,
      // ... other fields
    }
  });
}
```

---

## Testing Guide

### 1. Create a Grading Scale

```bash
curl -X POST http://localhost:8000/api/v1/grading-scales \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Scale",
    "schoolId": "your-school-uuid",
    "isDefault": true,
    "grades": [
      {
        "grade": "A",
        "minScore": 90,
        "maxScore": 100,
        "gpaValue": 4.0,
        "passingGrade": true
      },
      {
        "grade": "F",
        "minScore": 0,
        "maxScore": 89.99,
        "gpaValue": 0.0,
        "passingGrade": false
      }
    ]
  }'
```

### 2. Calculate Grade

```bash
curl -X POST http://localhost:8000/api/v1/grading-scales/:scaleId/calculate \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "score": 95
  }'
```

### 3. Get All Scales for School

```bash
curl -X GET "http://localhost:8000/api/v1/grading-scales?schoolId=your-school-uuid&includeGrades=true" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

---

## Security & Access Control

### Role-Based Permissions

| Action            | Superadmin | Admin | Teacher | Student | Parent |
| ----------------- | ---------- | ----- | ------- | ------- | ------ |
| Create Scale      | ✅         | ✅    | ❌      | ❌      | ❌     |
| Update Scale      | ✅         | ✅    | ❌      | ❌      | ❌     |
| Delete Scale      | ✅         | ✅    | ❌      | ❌      | ❌     |
| View Scales       | ✅         | ✅    | ✅      | ❌      | ❌     |
| Calculate Grade   | ✅         | ✅    | ✅      | ❌      | ❌     |
| Add Grade Item    | ✅         | ✅    | ❌      | ❌      | ❌     |
| Update Grade Item | ✅         | ✅    | ❌      | ❌      | ❌     |
| Remove Grade Item | ✅         | ✅    | ❌      | ❌      | ❌     |

### School-Based Access

- **Admins** can only access scales in their own school
- **Superadmins** can access scales in all schools
- **Teachers** can view scales in their school (read-only)

---

## Error Handling

### Common Errors

1. **404 Not Found**

   ```json
   {
     "statusCode": 404,
     "message": "Grading scale with ID xxx not found"
   }
   ```

2. **400 Bad Request - Overlapping Ranges**

   ```json
   {
     "statusCode": 400,
     "message": "Score ranges overlap: A (90-100) overlaps with B (85-95)"
   }
   ```

3. **400 Bad Request - Invalid Range**

   ```json
   {
     "statusCode": 400,
     "message": "minScore must be less than maxScore for grade A"
   }
   ```

4. **409 Conflict - Cannot Delete**
   ```json
   {
     "statusCode": 409,
     "message": "Cannot delete grading scale as it is referenced by existing grades"
   }
   ```

---

## Best Practices

### 1. **Always Create Comprehensive Scales**

- Include all possible score ranges (0-100)
- Define clear passing/failing thresholds
- Use consistent GPA values

### 2. **Use Default Scales**

- Set one default scale per school
- Use default scale for automatic grade calculation
- Override only when necessary

### 3. **Multi-Language Support**

- Always provide both English and Arabic names
- Use culturally appropriate grade labels
- Provide clear descriptions in both languages

### 4. **Validation Before Submission**

- Check for overlaps client-side before API call
- Ensure no gaps in score ranges
- Verify min < max for all grade items

### 5. **GPA Calculations**

- Use standard GPA scales (4.0, 5.0, etc.)
- Be consistent across all grade items
- Document your GPA system clearly

---

## Future Enhancements

### Planned Features

1. **Custom GPA Scales**
   - Support for 5.0, 10.0, and custom GPA scales
   - Weighted GPA calculations

2. **Grade Conversion**
   - Convert between different grading scales
   - Import/export grading scales

3. **Historical Tracking**
   - Version control for grading scales
   - Audit log for changes

4. **Analytics & Reports**
   - Grade distribution reports
   - Average GPA per class/school
   - Performance trends

5. **Integration with Grades Module**
   - Automatic grade calculation when entering scores
   - Bulk grade updates based on scale changes

---

## Related Modules

- **Grades Module**: Records student grades using grading scales
- **Schools Module**: Each school can have multiple grading scales
- **Academic Years Module**: Grading scales can be academic year-specific
- **Students Module**: Student performance is evaluated using grading scales

---

## Troubleshooting

### Problem: "Cannot create grading scale - ranges overlap"

**Solution:**

- Check that no two grade items have overlapping min/max scores
- Ensure max score of one grade is less than min score of the next

### Problem: "No grade found for score"

**Solution:**

- Ensure your grading scale covers the full 0-100 range
- Check that the score falls within at least one grade item's range

### Problem: "Cannot delete grading scale"

**Solution:**

- Remove all grade records that reference this scale first
- Or, mark the scale as inactive instead of deleting

---

## Support

For issues or questions about the Grading Scales module:

1. Check the API documentation at `/api/docs`
2. Review the test cases in the module
3. Contact the development team

---

**Module Status:** ✅ Production Ready  
**Last Updated:** November 10, 2025  
**Version:** 1.0.0
