# Feature Specification: Student 360 Intelligence Enhancement

**Status:** Approved  
**Target Milestone:** Enterprise Intelligence Core (Milestone Q1/Q2 Evolution)  
**Feature Owner:** Principal Product Manager & Senior Architect  
**Related Epic:** People Management, Academic Intelligence & Administrative Cockpit  

---

## 1. Business Problem & Motivation

### 1.1 User Story Framing (Mandatory — Constitution Article 19)
- **As a** School Principal, Academic Director, or Student Counselor,
- **I want** a unified, multi-dimensional 360-degree Intelligence Workspace for every student that aggregates real-time academic trajectories, attendance patterns, financial standing, family context, health alerts, and a consolidated chronological event timeline,
- **So that** I can make proactive, data-informed administrative and pedagogical decisions (such as early intervention on at-risk students, clearing graduation/enrollment holds, and facilitating parent conferences) in seconds without navigating across disconnected modules.

- **As an** Authorized School Administrator / Registrar,
- **I want** automated intelligence health indicators and risk warnings (e.g. chronic absenteeism, failing subject velocity, overdue financial blocks, critical medical restrictions) prominently surfaced on the student cockpit,
- **So that** student safeguarding and operational compliance are strictly enforced with zero administrative blind spots.

### 1.2 The Real School Problem
In modern school administration, student information is siloed across departments:
1. **Departmental Fragmentation:** Academics are stored in the gradebook, attendance in the daily roll-call/NFC gate, finances in the student ledger, health in the school clinic, and parent notes in behavioral logs.
2. **Delayed Intervention:** By the time a principal identifies that a student is failing or chronically absent, weeks have passed because correlation requires manual cross-tabulation across multiple software screens.
3. **Parent Conference Inefficiency:** When parents meet with school leadership, administrators spend 15–20 minutes assembling reports from different staff members to understand the complete picture of the student and their enrolled siblings.

### 1.3 Target Users & Personas
- **Primary Personas:** School Principal (`Manager` / `Admin` role), Academic Counselor, School Administrator (`Admin` role)
- **Secondary Personas:** Classroom & Subject Teachers (`Teacher` role), School Accountant (`Accountant` role), School Nurse (`Nurse` role)

### 1.4 Business & Product Value
- **Operational Speed:** Reduces student evaluation and parent preparation time from 15 minutes to under 30 seconds (96% time reduction).
- **Proactive Retention & Safeguarding:** Surfaces early warning signals for academic decline, truancy risks, and medical dietary restrictions.
- **Enterprise CRM Feel:** Delivers an institutional decision-making center that elevates the platform to enterprise ERP benchmarks.

---

## 2. Article 21 Change Impact Analysis Protocol

### 2.1 Affected Backend Modules
- `nestjs-school-api-v1/src/modules/people/students`:
  - Enhance `StudentStatisticsService` to compute multi-domain intelligence indices (Academic, Attendance, Finance, Behavior, Health, Siblings).
  - Add `StudentTimelineService` / endpoint aggregating chronological lifecycle events (Enrollment, Placement, Exams, Payments, Clinic, Notes).
  - Add `GET /students/:id/intelligence` endpoint in `students.controller.ts`.
- `nestjs-school-api-v1/src/modules/operations/fees-finance`:
  - Integrate financial statistics calculation with active `fee_invoices`, `fee_installments`, and `fee_adjustments` (preserving double-entry ledger truth).

### 2.2 Database & Schema Impact
- **No Schema Breaking Changes:**
  - Queries aggregate existing relational models:
    - `students`, `studentEnrollments`, `classes`, `gradeLevels`
    - `attendance` (Classroom & NFC events)
    - `grades`, `exams`, `homework_submissions`
    - `fee_invoices`, `fee_installments`, `fee_payments`, `fee_adjustments`
    - `parentStudents`, `users`
    - `studentNotes`, `studentComplaints`
    - `medicalRecords`, `studentWallets`
- **Performance Indices:** Existing compound indices on `[schoolId, studentId]` across these tables are leveraged for low-latency retrieval.

### 2.3 API Impact
- **New / Enhanced Endpoints:**
  - `GET /api/v1/students/:id/intelligence` — Consolidated 360 intelligence payload (Radar health index, academic velocity, attendance trends, ledger finance summary, family siblings, medical overview).
  - `GET /api/v1/students/:id/timeline` — Unified chronological activity timeline with filtering and pagination.

### 2.4 Frontend Impact (`school-dashboard`)
- **Enhanced `Student360Shell.tsx` & Overview Tab:**
  - Introduce `StudentIntelligenceRadarCard`: Visual multi-dimensional health indices (Academic, Attendance, Finance, Behavior) with risk badges.
  - Introduce `StudentAlertsBanner`: Actionable warning chips (Overdue Invoice, Truancy Alert, Medical Restriction, Missing Assignment).
  - Introduce `FamilySiblingsCard`: Live list of discovered siblings enrolled in the school.
  - Introduce `StudentActivityTimelineTab`: Chronological timeline stream with icon badges per event domain.
  - Enhance existing tabs (`GradesExamsTab`, `AttendanceTab`, `FeesAccountTab`, `HealthTab`) with rich analytics cards.
- **Bilingual Localization:**
  - New and updated keys added to `messages/en/students.json` and `messages/ar/students.json`.

### 2.5 Security Impact
- **Strict Multi-Tenant Scoping:** All statistics and timeline events verified against `req.schoolId`.
- **Role-Based Permission Filtering:**
  - Financial data only exposed to roles with finance viewing privileges (`Admin`, `Accountant`, `Superadmin`).
  - Medical records only exposed to authorized roles (`Nurse`, `Admin`, `Principal`).
  - Parent/Student users restricted strictly to linked student profiles.

### 2.6 Migration Impact
- 100% backward compatible. Does not alter existing student record structures or write paths.

---

## 3. Detailed Business Requirements & Functional Architecture

```text
+----------------------------------------------------------------------------------------------------+
|                                    STUDENT 360 INTELLIGENCE ARCHITECTURE                           |
|                                                                                                    |
|  [PERSISTENT HEADER]  Avatar, Student Name, Admission #, Grade/Class, Year Context, Health Badge   |
|                                                                                                    |
|  [INTELLIGENCE RADAR] [ Academic: 92% ] [ Attendance: 96% ] [ Finance: Clear ] [ Behavior: Good ]  |
|  [ACTIVE ALERTS]      ⚠️ 1 Overdue Invoice (SAR 1,200) | ℹ️ Peanut Allergy Medical Alert          |
|                                                                                                    |
|  [11 MODULAR TABS]                                                                                 |
|  - 01. Overview (Intelligence Cockpit)        - 07. Fees & Double-Entry Ledger                     |
|  - 02. Profile & Demographics                - 08. Guardians & Enrolled Siblings                  |
|  - 03. Academic Enrollment                   - 09. Medical & Safeguarding Health                   |
|  - 04. Section Placement & History           - 10. Behavioral & Teacher Notes                     |
|  - 05. Attendance Intelligence & Trends      - 11. Consolidated Chronological Timeline            |
|  - 06. Grades & Subject Radar Matrix                                                               |
+----------------------------------------------------------------------------------------------------+
```

### 3.1 Executive Student Summary & Health Radar
- **Multi-Dimensional Health Score (0–100):**
  - **Academic Health:** Percentage average of active term exam scores and homework completion rate.
  - **Attendance Health:** Overall attendance percentage (`(Present + Late) / Total Days * 100`).
  - **Financial Clearance:** Status (`CLEAR` if balance == 0, `PENDING` if current open invoice, `OVERDUE_RISK` if past due date).
  - **Behavioral Standing:** Ratio of positive teacher notes vs disciplinary incidents.
- **Actionable Alerts Banner:**
  - Prominently surfaces active warnings with direct tab navigation buttons.

### 3.2 Academic Intelligence
- **Subject Performance Matrix:** Subject name, current score average, letter grade, and trajectory indicator (`UP` / `DOWN` / `STABLE`).
- **Highest & Lowest Performance Indicators:** Instant visibility on student strengths and areas requiring support.
- **Exam History & Grade Point Average (GPA).**

### 3.3 Attendance Intelligence
- **Attendance Metrics:** Present days, Late days, Excused absences, Unexcused absences.
- **Truancy Risk Indicator:** Categorized as `LOW` (>90%), `MEDIUM` (80–90%), `HIGH` (<80%).
- **Monthly Attendance Distribution:** Trajectory across terms.

### 3.4 Financial Intelligence
- **Single Source of Truth:** Aggregated directly from `fee_invoices`, `fee_installments`, `fee_adjustments`, and student wallet.
- **Clear Breakdown:** Gross fee structure amounts, Sibling discounts and scholarship waivers, Paid amounts, Net outstanding balance.

### 3.5 Parent, Guardian & Sibling Context
- **Primary Guardians:** Names, relationship, verified phone, email, and app engagement indicator.
- **Enrolled Siblings Auto-Discovery:** Discovers all active students sharing guardians in the school. Displays sibling name, grade, class, and quick-link to sibling's Student 360 profile.

### 3.6 Health & Medical Safeguarding
- **Medical Profile:** Blood group, emergency physician contact, allergies, chronic conditions, and physical activity restrictions.
- **Clinic Visits:** Recent school clinic check-ins and administered treatments.

### 3.7 Unified Chronological Activity Timeline
- **Consolidated Event Stream:**
  - 🎓 `ENROLLMENT`: Admission created, term promotion, section placement.
  - 📊 `ACADEMIC`: Exam scores published, report cards generated.
  - ⏰ `ATTENDANCE`: Consecutive absence alerts, gate NFC check-in anomalies.
  - 💳 `FINANCIAL`: Invoices issued, online checkout settlements, receipt generation.
  - 🏥 `HEALTH`: School clinic visits, incident logs.
  - 📝 `NOTES`: Teacher remarks, behavioral observations.

---

## 4. API Specifications & Data Contracts

### 4.1 Get Student 360 Intelligence
```http
GET /api/v1/students/:id/intelligence
Authorization: Bearer <jwt_token>
```

**Response Payload (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "studentId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "studentName": "Youssef Ahmed",
    "radar": {
      "academicScore": 88.5,
      "attendanceScore": 94.2,
      "financialStatus": "OVERDUE",
      "behaviorScore": 95.0,
      "overallHealth": "GOOD"
    },
    "alerts": [
      {
        "type": "FINANCIAL",
        "severity": "WARNING",
        "messageEn": "Tuition invoice INV-2026-004 is overdue by 12 days",
        "messageAr": "فاتورة المصروفات INV-2026-004 متأخرة السداد منذ 12 يوماً",
        "targetTab": "fees"
      },
      {
        "type": "MEDICAL",
        "severity": "INFO",
        "messageEn": "Student has chronic peanut allergy",
        "messageAr": "الطالب يعاني من حساسية شديدة من الفول السوداني",
        "targetTab": "health"
      }
    ],
    "academic": {
      "gpa": 3.75,
      "averageGrade": 88.5,
      "rank": 4,
      "totalStudentsInGrade": 120,
      "totalExams": 8,
      "subjects": [
        { "subjectName": "Mathematics", "score": 92.0, "letterGrade": "A", "trend": "UP" },
        { "subjectName": "Science", "score": 85.0, "letterGrade": "B+", "trend": "STABLE" }
      ]
    },
    "attendance": {
      "totalDays": 45,
      "presentDays": 41,
      "lateDays": 2,
      "excusedAbsences": 1,
      "unexcusedAbsences": 1,
      "attendancePercentage": 95.55,
      "truancyRisk": "LOW"
    },
    "financial": {
      "totalInvoiced": 12000.0,
      "paidAmount": 8000.0,
      "balanceAmount": 4000.0,
      "overdueAmount": 4000.0,
      "discountsTotal": 1200.0,
      "walletBalance": 150.0,
      "currency": "EGP"
    },
    "family": {
      "guardians": [
        { "id": "uuid", "name": "Ahmed Mohamed", "relationship": "Father", "phone": "+201000000000" }
      ],
      "siblings": [
        { "studentId": "uuid-2", "name": "Nour Ahmed", "gradeLevel": "Grade 4", "className": "4-A", "status": "Active" }
      ]
    },
    "health": {
      "bloodGroup": "O+",
      "allergies": ["Peanut"],
      "chronicConditions": [],
      "clinicVisitsCount": 2
    }
  },
  "message": "Student 360 intelligence retrieved successfully"
}
```

### 4.2 Get Student Chronological Timeline
```http
GET /api/v1/students/:id/timeline?page=1&limit=20&category=ALL
Authorization: Bearer <jwt_token>
```

---

## 5. Acceptance Criteria

- [ ] **AC-1:** Principal/Admin opening any student's Student 360 immediately sees the multi-dimensional Health Radar and active risk alerts.
- [ ] **AC-2:** Financial intelligence strictly reflects General Ledger and invoice balances (total invoiced, discounts, paid, balance).
- [ ] **AC-3:** Enrolled siblings sharing parents in the same school are automatically listed with clickable navigation.
- [ ] **AC-4:** Activity Timeline aggregates chronological events across academics, attendance, fees, health, and notes.
- [ ] **AC-5:** Full Modern Standard Arabic and English localization with zero layout distortion in RTL mode.
- [ ] **AC-6:** Financial and Medical tabs/cards respect role-based authorization rules (e.g. non-finance roles do not see raw financial amounts).

---

## 6. Verification & Quality Gates

- **Unit Tests:** `student-statistics.service.spec.ts` & `student-intelligence.service.spec.ts` verifying radar score calculations, sibling discovery, and timeline aggregation.
- **Frontend Quality:** `npx tsc --noEmit`, `npm run check:nav`, `npm run check:i18n`.
- **Backend Quality:** `nest build` exit code 0.
