## Model → Module Map

Complete mapping from Prisma models to modules and phases.

| Model                 | Module(s)                              | Phase                      |
| --------------------- | -------------------------------------- | -------------------------- |
| Schools               | Schools                                | 01 – Tenancy & Security    |
| AuditLogs             | Admin Operations (Audit)               | 12 – Admin Operations      |
| FailedLogins          | Auth/Audit                             | 01 – Tenancy & Security    |
| Permissions           | Permissions                            | 01 – Tenancy & Security    |
| RefreshTokens         | Auth                                   | 01 – Tenancy & Security    |
| Roles                 | Roles                                  | 01 – Tenancy & Security    |
| UserPermissions       | RBAC                                   | 01 – Tenancy & Security    |
| Users                 | Users                                  | 01 – Tenancy & Security    |
| VerificationTokens    | Auth                                   | 01 – Tenancy & Security    |
| LoginHistory          | Auth/Audit                             | 01 – Tenancy & Security    |
| Parents               | Parents                                | 03 – People                |
| ParentStudents        | ParentStudents (link)                  | 03 – People                |
| Staff                 | People/HR (Staff)                      | 03 – People                |
| Students              | Students                               | 03 – People                |
| Teachers              | Teachers                               | 03 – People                |
| AcademicYears         | AcademicYears                          | 02 – Academic Structure    |
| ClassAttendance       | Attendance                             | 05 – Attendance & Calendar |
| Classes               | Classes                                | 02 – Academic Structure    |
| ClassSubjects         | ClassSubjects                          | 02 – Academic Structure    |
| GradeLevels           | GradeLevels                            | 02 – Academic Structure    |
| StudentAcademicYears  | Enrollment (Students ↔ AcademicYears) | 02 – Academic Structure    |
| StudentSubjects       | Enrollment (Students ↔ Subjects)      | 02 – Academic Structure    |
| Subjects              | Subjects                               | 02 – Academic Structure    |
| Timetables            | Timetables                             | 02 – Academic Structure    |
| Attendance            | Attendance                             | 05 – Attendance & Calendar |
| Devices               | Device/NFC                             | 12 – Admin Operations      |
| NfcDeviceActivation   | Device/NFC                             | 12 – Admin Operations      |
| NfcTags               | Device/NFC                             | 12 – Admin Operations      |
| Announcements         | Announcements                          | 06 – Communications        |
| Events                | Events                                 | 06 – Communications        |
| Messages              | Messaging                              | 06 – Communications        |
| UserNotifications     | Notifications                          | 06 – Communications        |
| ChatMembers           | Chat                                   | 06 – Communications        |
| ChatMessages          | Chat                                   | 06 – Communications        |
| Chats                 | Chat                                   | 06 – Communications        |
| Exams                 | Exams                                  | 04 – Learning Flow         |
| Homework              | Homework                               | 04 – Learning Flow         |
| HomeworkSubmissions   | Homework Submissions                   | 04 – Learning Flow         |
| Grades                | Grades                                 | 04 – Learning Flow         |
| GradingScaleItems     | Grading Scales                         | 04 – Learning Flow         |
| GradingScales         | Grading Scales                         | 04 – Learning Flow         |
| AbsenceRequests       | Attendance                             | 05 – Attendance & Calendar |
| ComplaintBox          | Communications (Feedback)              | 06 – Communications        |
| SubjectMaterials      | Materials                              | 04 – Learning Flow         |
| TeacherNotes          | Teacher Notes                          | 04 – Learning Flow         |
| CafeteriaItems        | Cafeteria                              | 07 – Payments & Cafeteria  |
| CafeteriaOrderItems   | Cafeteria                              | 07 – Payments & Cafeteria  |
| CafeteriaOrders       | Cafeteria                              | 07 – Payments & Cafeteria  |
| StudentRestrictions   | Admin Operations (Policies)            | 12 – Admin Operations      |
| StudentWallets        | Wallets                                | 07 – Payments & Cafeteria  |
| WalletTransactions    | Wallets                                | 07 – Payments & Cafeteria  |
| OnlinePayments        | Payments                               | 07 – Payments & Cafeteria  |
| StudentFees           | Fees                                   | 07 – Payments & Cafeteria  |
| OfferRedemptions      | Offers                                 | 07 – Payments & Cafeteria  |
| PartnerOffers         | Offers                                 | 07 – Payments & Cafeteria  |
| Partners              | Partners                               | 07 – Payments & Cafeteria  |
| AcademicCalendar      | Academic Calendar                      | 05 – Attendance & Calendar |
| Buses                 | Transport                              | 08 – Transport             |
| BusRoutes             | Transport                              | 08 – Transport             |
| StudentBusRoutes      | Transport                              | 08 – Transport             |
| CurriculumFeedback    | Learning Feedback                      | 04 – Learning Flow         |
| Leaves                | Admin Operations (HR)                  | 12 – Admin Operations      |
| Salaries              | Admin Operations (HR/Payroll)          | 12 – Admin Operations      |
| TeacherEvaluations    | Learning/People (Evaluations)          | 04 – Learning Flow         |
| BorrowRecords         | Library                                | 09 – Library               |
| LibraryBooks          | Library                                | 09 – Library               |
| MedicalRecords        | Medical                                | 10 – Health                |
| Activities            | Activities                             | 11 – Activities            |
| ActivityAttendance    | Activities                             | 11 – Activities            |
| ActivityFeedback      | Activities                             | 11 – Activities            |
| ActivityRegistrations | Activities                             | 11 – Activities            |
| ActivitySupervisors   | Activities                             | 11 – Activities            |
| AppUsageLogs          | Admin Operations (Usage)               | 12 – Admin Operations      |
| SchoolModule          | Admin Operations (Feature Flags)       | 12 – Admin Operations      |
| SchoolSettings        | Admin Operations (Settings)            | 12 – Admin Operations      |
| MediaFiles            | Media                                  | 13 – Uploads & Media       |
| NotificationTemplates | Notifications                          | 06 – Communications        |
| Uploads               | Uploads                                | 13 – Uploads & Media       |
| RateLimits            | Rate Limits                            | 12 – Admin Operations      |
