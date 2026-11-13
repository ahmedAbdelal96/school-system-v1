-- CreateEnum
CREATE TYPE "RoleType" AS ENUM ('Superadmin', 'ITSupport', 'Admin', 'Manager', 'ITSchool', 'HR', 'Teacher', 'Student', 'Parent', 'Staff', 'Guest', 'Librarian', 'Accountant', 'Nurse', 'CafeteriaStaff', 'BusDriver', 'Counselor', 'Receptionist', 'Security', 'Auditor', 'Developer', 'Other');

-- CreateEnum
CREATE TYPE "StudentStatus" AS ENUM ('Active', 'Inactive', 'Graduated', 'Suspended');

-- CreateEnum
CREATE TYPE "AttendanceStatus" AS ENUM ('Present', 'Absent', 'Late', 'Boarded', 'Left');

-- CreateEnum
CREATE TYPE "DeviceLocationType" AS ENUM ('Bus', 'Class');

-- CreateEnum
CREATE TYPE "CafeteriaStatus" AS ENUM ('Available', 'Unavailable');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('Pending', 'Success', 'Failed');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('Pending', 'Completed', 'Canceled');

-- CreateEnum
CREATE TYPE "ModuleStatus" AS ENUM ('Enabled', 'Disabled');

-- CreateEnum
CREATE TYPE "ActivityStatus" AS ENUM ('Active', 'Inactive', 'Completed');

-- CreateEnum
CREATE TYPE "LeaveStatus" AS ENUM ('Pending', 'Approved', 'Rejected');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('Cash', 'Card', 'Online', 'BankTransfer');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('Active', 'Inactive', 'Suspended', 'Pending', 'Locked', 'Deleted');

-- CreateEnum
CREATE TYPE "SchoolStatus" AS ENUM ('Active', 'Inactive', 'Deleted');

-- CreateEnum
CREATE TYPE "ItemRestrictionType" AS ENUM ('WhiteList', 'GrayList', 'BlackList');

-- CreateEnum
CREATE TYPE "FileCategory" AS ENUM ('Avatar', 'Logo', 'Document', 'Image', 'Video', 'Audio', 'Other');

-- CreateEnum
CREATE TYPE "FileAccessLevel" AS ENUM ('Public', 'Private', 'School', 'Authorized');

-- CreateEnum
CREATE TYPE "MaterialType" AS ENUM ('Link', 'PDF', 'Image', 'Video', 'Document');

-- CreateEnum
CREATE TYPE "AbsenceType" AS ENUM ('Absence', 'EarlyLeave');

-- CreateEnum
CREATE TYPE "RequestStatus" AS ENUM ('Pending', 'Approved', 'Rejected', 'Cancelled');

-- CreateEnum
CREATE TYPE "ComplaintType" AS ENUM ('Complaint', 'Suggestion', 'UrgentIssue');

-- CreateEnum
CREATE TYPE "ComplaintStatus" AS ENUM ('Pending', 'UnderReview', 'Resolved', 'Flagged');

-- CreateEnum
CREATE TYPE "PartnerStatus" AS ENUM ('Active', 'Inactive', 'Suspended');

-- CreateEnum
CREATE TYPE "ExamType" AS ENUM ('CheckTest', 'MidTerm', 'Final', 'Quiz');

-- CreateEnum
CREATE TYPE "CalendarEventType" AS ENUM ('Holiday', 'Exam', 'Event', 'Activity', 'Meeting');

-- CreateEnum
CREATE TYPE "TransactionType" AS ENUM ('Credit', 'Debit', 'Refund');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('System', 'Academic', 'Attendance', 'Payment', 'Activity', 'Message', 'Announcement', 'Alert');

-- CreateEnum
CREATE TYPE "NotificationPriority" AS ENUM ('Low', 'Medium', 'High', 'Urgent');

-- CreateEnum
CREATE TYPE "MessageStatus" AS ENUM ('Sent', 'Delivered', 'Read', 'Deleted');

-- CreateEnum
CREATE TYPE "ChatType" AS ENUM ('Individual', 'Group', 'Broadcast');

-- CreateEnum
CREATE TYPE "SchoolType" AS ENUM ('Public', 'Private', 'International', 'Religious', 'Vocational', 'Charter');

-- CreateEnum
CREATE TYPE "FileType" AS ENUM ('Image', 'PDF', 'Video', 'Audio', 'Document', 'Spreadsheet', 'Presentation');

-- CreateTable
CREATE TABLE "schools" (
    "_id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "nameAr" VARCHAR(255) DEFAULT '',
    "status" "SchoolStatus" NOT NULL DEFAULT 'Active',
    "type" "SchoolType",
    "address" TEXT,
    "phone" VARCHAR(20),
    "countryCode" VARCHAR(5),
    "email" VARCHAR(100),
    "website" VARCHAR(255),
    "logo" VARCHAR(500),
    "currency" VARCHAR(3) NOT NULL DEFAULT 'SAR',
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(6),
    "deletedBy" UUID,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "schools_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "auditLogs" (
    "id" SERIAL NOT NULL,
    "userId" UUID,
    "action" VARCHAR(100) NOT NULL,
    "category" VARCHAR(50) NOT NULL,
    "resourceType" VARCHAR(100),
    "resourceId" VARCHAR(100),
    "ipAddress" VARCHAR(45),
    "userAgent" TEXT,
    "details" JSONB,
    "severity" VARCHAR(20) DEFAULT 'info',
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auditLogs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "failedLogins" (
    "id" SERIAL NOT NULL,
    "email" VARCHAR(255),
    "ipAddress" VARCHAR(45),
    "userAgent" TEXT,
    "failureReason" VARCHAR(100),
    "attemptedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "failedLogins_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permissions" (
    "_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "nameAr" VARCHAR(100) DEFAULT '',
    "description" TEXT,
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "refreshTokens" (
    "_id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "token" TEXT NOT NULL,
    "deviceInfo" TEXT,
    "ipAddress" INET,
    "expiresAt" TIMESTAMP(6) NOT NULL,
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refreshTokens_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "roles" (
    "_id" UUID NOT NULL,
    "name" "RoleType" NOT NULL,
    "description" TEXT,
    "isSystem" BOOLEAN DEFAULT false,
    "isDeleted" BOOLEAN DEFAULT false,
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "userPermissions" (
    "_id" UUID NOT NULL,
    "userId" UUID,
    "permissionId" UUID,
    "granted" BOOLEAN DEFAULT true,
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "userPermissions_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "users" (
    "_id" UUID NOT NULL,
    "schoolId" UUID,
    "fullName" VARCHAR(255) NOT NULL,
    "nameAr" VARCHAR(255) DEFAULT '',
    "email" VARCHAR(100),
    "phone" VARCHAR(20),
    "avatar" VARCHAR(500),
    "roleId" UUID,
    "passwordHash" TEXT NOT NULL,
    "status" "UserStatus" DEFAULT 'Active',
    "lastLogin" TIMESTAMP(6),
    "tokenVersion" INTEGER NOT NULL DEFAULT 0,
    "failedAttempts" INTEGER DEFAULT 0,
    "twoFactorEnabled" BOOLEAN NOT NULL DEFAULT false,
    "twoFactorSecret" TEXT,
    "backupCodes" TEXT[],
    "emailVerified" BOOLEAN DEFAULT false,
    "emailVerifiedAt" TIMESTAMP(6),
    "phoneVerified" BOOLEAN DEFAULT false,
    "phoneVerifiedAt" TIMESTAMP(6),
    "lockedUntil" TIMESTAMP(6),
    "lastFailedLogin" TIMESTAMP(6),
    "isDeleted" BOOLEAN DEFAULT false,
    "createdBy" UUID,
    "updatedBy" UUID,
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "verificationTokens" (
    "id" SERIAL NOT NULL,
    "userId" UUID NOT NULL,
    "token" VARCHAR(255) NOT NULL,
    "tokenType" VARCHAR(50) NOT NULL,
    "expiresAt" TIMESTAMP(6) NOT NULL,
    "usedAt" TIMESTAMP(6),
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verificationTokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loginHistory" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "email" VARCHAR(255),
    "userId" UUID NOT NULL,
    "ipAddress" VARCHAR(45),
    "deviceInfo" TEXT,
    "userAgent" TEXT,
    "status" TEXT NOT NULL,
    "loginAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "logoutAt" TIMESTAMP(6),
    "failureReason" VARCHAR(255),
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "loginHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parents" (
    "_id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "relationship" VARCHAR(50),
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(6),
    "deletedBy" UUID,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "parents_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "parentStudents" (
    "_id" UUID NOT NULL,
    "parentId" UUID,
    "studentId" UUID,
    "schoolId" UUID,
    "relationship" VARCHAR(50),
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "parentStudents_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "staff" (
    "_id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "position" VARCHAR(100),
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(6),
    "deletedBy" UUID,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "staff_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "students" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "gradeLevelId" UUID NOT NULL,
    "classId" UUID,
    "status" "StudentStatus" NOT NULL DEFAULT 'Active',
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(6),
    "deletedBy" UUID,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "students_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "teachers" (
    "_id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(6),
    "deletedBy" UUID,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "teachers_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "academicYears" (
    "_id" UUID NOT NULL,
    "schoolId" UUID,
    "name" VARCHAR(50) NOT NULL,
    "nameAr" VARCHAR(50) DEFAULT '',
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "status" VARCHAR(20) DEFAULT 'active',
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "academicYears_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "classAttendance" (
    "_id" UUID NOT NULL,
    "timetableId" UUID,
    "studentId" UUID,
    "date" DATE NOT NULL,
    "status" "AttendanceStatus",
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "classAttendance_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "classes" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "nameAr" VARCHAR(100) DEFAULT '',
    "gradeLevelId" UUID NOT NULL,
    "maxStudents" INTEGER DEFAULT 35,
    "minStudents" INTEGER DEFAULT 10,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(6),
    "deletedBy" UUID,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "classes_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "classSubjects" (
    "_id" UUID NOT NULL,
    "classId" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "subjectId" UUID NOT NULL,
    "teacherId" UUID NOT NULL,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "classSubjects_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "gradeLevels" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "nameAr" VARCHAR(100) DEFAULT '',
    "code" VARCHAR(20) NOT NULL,
    "stage" VARCHAR(50),
    "description" TEXT,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(6),
    "deletedBy" UUID,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "gradeLevels_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "studentAcademicYears" (
    "_id" UUID NOT NULL,
    "studentId" UUID,
    "schoolId" UUID,
    "academicYearId" UUID,
    "classId" UUID,
    "enrolledAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "status" "StudentStatus" DEFAULT 'Active',
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "studentAcademicYears_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "studentSubjects" (
    "_id" UUID NOT NULL,
    "studentId" UUID,
    "schoolId" UUID,
    "academicYearId" UUID,
    "subjectId" UUID,
    "grade" DECIMAL(5,2),
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "studentSubjects_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "subjects" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "nameAr" VARCHAR(100) DEFAULT '',
    "code" VARCHAR(50) NOT NULL,
    "description" TEXT,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(6),
    "deletedBy" UUID,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "subjects_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "timetables" (
    "_id" UUID NOT NULL,
    "schoolId" UUID,
    "academicYearId" UUID,
    "classId" UUID,
    "subjectId" UUID,
    "teacherId" UUID,
    "dayOfWeek" VARCHAR(10),
    "startTime" TIME(6) NOT NULL,
    "endTime" TIME(6) NOT NULL,
    "location" VARCHAR(100),
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "timetables_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "attendance" (
    "_id" UUID NOT NULL,
    "schoolId" UUID,
    "studentId" UUID,
    "deviceId" UUID,
    "timestamp" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "status" "AttendanceStatus",
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendance_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "devices" (
    "_id" UUID NOT NULL,
    "schoolId" UUID,
    "deviceUid" VARCHAR(100) NOT NULL,
    "locationType" "DeviceLocationType",
    "locationId" UUID,
    "status" VARCHAR(20) DEFAULT 'active',
    "lastOnline" TIMESTAMP(6),
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "devices_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "nfc_device_activation" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "deviceId" UUID NOT NULL,
    "activatedBy" UUID NOT NULL,
    "activatedAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deactivatedAt" TIMESTAMP(6),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "location" VARCHAR(255),
    "notes" TEXT,

    CONSTRAINT "nfc_device_activation_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "nfcTags" (
    "_id" UUID NOT NULL,
    "schoolId" UUID,
    "studentId" UUID,
    "tagUid" VARCHAR(100) NOT NULL,
    "status" VARCHAR(20) DEFAULT 'active',
    "issuedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "nfcTags_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "announcements" (
    "_id" UUID NOT NULL,
    "schoolId" UUID,
    "title" VARCHAR(255) NOT NULL,
    "titleAr" VARCHAR(255) DEFAULT '',
    "content" TEXT NOT NULL,
    "audience" VARCHAR(50),
    "date" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "announcements_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "events" (
    "_id" UUID NOT NULL,
    "schoolId" UUID,
    "title" VARCHAR(255) NOT NULL,
    "titleAr" VARCHAR(255) DEFAULT '',
    "description" TEXT,
    "startTime" TIMESTAMP(6),
    "endTime" TIMESTAMP(6),
    "audience" VARCHAR(50),
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "events_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "messages" (
    "_id" UUID NOT NULL,
    "senderId" UUID,
    "schoolId" UUID,
    "receiverId" UUID,
    "subject" VARCHAR(255) NOT NULL,
    "content" TEXT NOT NULL,
    "sentAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "messages_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "user_notifications" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "type" "NotificationType" NOT NULL,
    "priority" "NotificationPriority" NOT NULL DEFAULT 'Medium',
    "title" VARCHAR(255) NOT NULL,
    "titleAr" VARCHAR(255) DEFAULT '',
    "body" TEXT NOT NULL,
    "data" JSONB,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "readAt" TIMESTAMP(6),
    "isSent" BOOLEAN NOT NULL DEFAULT false,
    "sentAt" TIMESTAMP(6),
    "scheduledFor" TIMESTAMP(6),
    "expiresAt" TIMESTAMP(6),
    "actionUrl" VARCHAR(500),
    "imageUrl" VARCHAR(500),
    "sendPushEnabled" BOOLEAN NOT NULL DEFAULT true,
    "sendEmailEnabled" BOOLEAN NOT NULL DEFAULT false,
    "sendSmsEnabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "user_notifications_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "chat_members" (
    "_id" UUID NOT NULL,
    "chatId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "isAdmin" BOOLEAN NOT NULL DEFAULT false,
    "isMuted" BOOLEAN NOT NULL DEFAULT false,
    "joinedAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leftAt" TIMESTAMP(6),
    "lastReadAt" TIMESTAMP(6),
    "unreadCount" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "chat_members_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "chat_messages" (
    "_id" UUID NOT NULL,
    "chatId" UUID NOT NULL,
    "senderId" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "messageType" VARCHAR(50) NOT NULL DEFAULT 'text',
    "content" TEXT,
    "mediaUrl" VARCHAR(500),
    "mediaType" VARCHAR(50),
    "mediaSize" INTEGER,
    "status" "MessageStatus" NOT NULL DEFAULT 'Sent',
    "isEdited" BOOLEAN NOT NULL DEFAULT false,
    "editedAt" TIMESTAMP(6),
    "replyToId" UUID,
    "readBy" JSONB,
    "deliveredTo" JSONB,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "chat_messages_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "chats" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "type" "ChatType" NOT NULL DEFAULT 'Individual',
    "name" VARCHAR(255),
    "nameAr" VARCHAR(255) DEFAULT '',
    "description" TEXT,
    "avatarUrl" VARCHAR(500),
    "createdBy" UUID NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "chats_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "exams" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "subjectId" UUID NOT NULL,
    "classId" UUID NOT NULL,
    "academicYearId" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "nameAr" VARCHAR(255) DEFAULT '',
    "type" "ExamType" NOT NULL,
    "examDate" DATE NOT NULL,
    "startTime" TIME(6) NOT NULL,
    "endTime" TIME(6) NOT NULL,
    "duration" INTEGER NOT NULL,
    "totalMarks" DECIMAL(10,2) NOT NULL,
    "passingMarks" DECIMAL(10,2) NOT NULL,
    "room" VARCHAR(100),
    "instructions" TEXT,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "exams_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "homework" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "subjectId" UUID NOT NULL,
    "classId" UUID NOT NULL,
    "teacherId" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "titleAr" VARCHAR(255) DEFAULT '',
    "description" TEXT NOT NULL,
    "attachmentUrl" VARCHAR(500),
    "dueDate" TIMESTAMP(6) NOT NULL,
    "totalMarks" DECIMAL(10,2),
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "homework_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "homework_submissions" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "homeworkId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "submissionUrl" VARCHAR(500),
    "submittedText" TEXT,
    "submittedAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "marksObtained" DECIMAL(10,2),
    "feedback" TEXT,
    "gradedBy" UUID,
    "gradedAt" TIMESTAMP(6),
    "isLate" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "homework_submissions_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "grades" (
    "_id" UUID NOT NULL,
    "schoolId" UUID,
    "studentId" UUID,
    "subjectId" UUID,
    "academicYearId" UUID,
    "teacherId" UUID,
    "examType" VARCHAR(50),
    "score" DECIMAL(5,2),
    "gradeLabel" VARCHAR(10),
    "remarks" TEXT,
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "grades_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "gradingScaleItems" (
    "_id" UUID NOT NULL,
    "gradingScaleId" UUID,
    "schoolId" UUID,
    "gradeLabel" VARCHAR(10) NOT NULL,
    "minScore" DECIMAL(5,2),
    "maxScore" DECIMAL(5,2),
    "remarks" VARCHAR(100),
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gradingScaleItems_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "gradingScales" (
    "_id" UUID NOT NULL,
    "schoolId" UUID,
    "name" VARCHAR(50) NOT NULL,
    "nameAr" VARCHAR(50) DEFAULT '',
    "description" TEXT,
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gradingScales_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "absence_requests" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "parentId" UUID NOT NULL,
    "type" "AbsenceType" NOT NULL,
    "fromDate" DATE NOT NULL,
    "toDate" DATE,
    "reason" TEXT NOT NULL,
    "status" "RequestStatus" NOT NULL DEFAULT 'Pending',
    "reviewedBy" UUID,
    "reviewedAt" TIMESTAMP(6),
    "reviewNotes" TEXT,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "absence_requests_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "complaint_box" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "type" "ComplaintType" NOT NULL,
    "subject" VARCHAR(255) NOT NULL,
    "description" TEXT NOT NULL,
    "status" "ComplaintStatus" NOT NULL DEFAULT 'Pending',
    "isAnonymous" BOOLEAN NOT NULL DEFAULT false,
    "attachmentUrl" VARCHAR(500),
    "response" TEXT,
    "respondedBy" UUID,
    "respondedAt" TIMESTAMP(6),
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "complaint_box_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "subject_materials" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "subjectId" UUID NOT NULL,
    "teacherId" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "titleAr" VARCHAR(255) DEFAULT '',
    "description" TEXT,
    "materialType" "MaterialType" NOT NULL,
    "fileUrl" VARCHAR(500),
    "externalUrl" VARCHAR(500),
    "fileSize" INTEGER,
    "viewCount" INTEGER NOT NULL DEFAULT 0,
    "downloadCount" INTEGER NOT NULL DEFAULT 0,
    "isVisible" BOOLEAN NOT NULL DEFAULT true,
    "uploadedAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "subject_materials_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "teacher_notes" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "teacherId" UUID NOT NULL,
    "note" TEXT NOT NULL,
    "isPrivate" BOOLEAN NOT NULL DEFAULT true,
    "date" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "teacher_notes_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "cafeteriaItems" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "nameAr" VARCHAR(100) DEFAULT '',
    "price" DECIMAL(10,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'SAR',
    "category" VARCHAR(50),
    "stock" INTEGER DEFAULT 0,
    "status" "CafeteriaStatus" NOT NULL DEFAULT 'Available',
    "imageUrl" TEXT,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "cafeteriaItems_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "cafeteriaOrderItems" (
    "_id" UUID NOT NULL,
    "schoolId" UUID,
    "orderId" UUID,
    "itemId" UUID,
    "quantity" INTEGER DEFAULT 1,
    "price" DECIMAL(10,2),
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cafeteriaOrderItems_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "cafeteriaOrders" (
    "_id" UUID NOT NULL,
    "schoolId" UUID,
    "studentId" UUID,
    "totalPrice" DECIMAL(10,2),
    "status" "OrderStatus",
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cafeteriaOrders_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "student_restrictions" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "itemId" UUID NOT NULL,
    "restrictionType" "ItemRestrictionType" NOT NULL,
    "reason" TEXT,
    "createdBy" UUID NOT NULL,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "student_restrictions_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "studentWallets" (
    "_id" UUID NOT NULL,
    "schoolId" UUID,
    "studentId" UUID,
    "balance" DECIMAL(10,2) DEFAULT 0,
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "studentWallets_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "walletTransactions" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "walletId" UUID NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "transactionType" "TransactionType" NOT NULL,
    "paymentMethod" "PaymentMethod",
    "currency" VARCHAR(3) NOT NULL DEFAULT 'SAR',
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "walletTransactions_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "onlinePayments" (
    "_id" UUID NOT NULL,
    "schoolId" UUID,
    "walletId" UUID,
    "feeId" UUID,
    "provider" VARCHAR(50),
    "amount" DECIMAL(10,2),
    "status" "PaymentStatus",
    "referenceId" VARCHAR(100),
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "onlinePayments_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "studentFees" (
    "_id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "feeType" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "paidBy" UUID,
    "amount" DECIMAL(10,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'SAR',
    "dueDate" DATE NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'unpaid',
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "studentFees_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "offer_redemptions" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "offerId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "redeemedAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,

    CONSTRAINT "offer_redemptions_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "partner_offers" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "partnerId" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "titleAr" VARCHAR(255) DEFAULT '',
    "description" TEXT NOT NULL,
    "discountPercent" DECIMAL(5,2),
    "discountAmount" DECIMAL(10,2),
    "imageUrl" VARCHAR(500),
    "termsConditions" TEXT,
    "validFrom" DATE NOT NULL,
    "validUntil" DATE NOT NULL,
    "maxRedemptions" INTEGER,
    "currentRedemptions" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "partner_offers_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "partners" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "businessName" VARCHAR(255) NOT NULL,
    "businessType" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "logoUrl" VARCHAR(500),
    "contactEmail" VARCHAR(255),
    "contactPhone" VARCHAR(50),
    "address" TEXT,
    "status" "PartnerStatus" NOT NULL DEFAULT 'Active',
    "commissionRate" DECIMAL(5,2),
    "contractStartDate" DATE,
    "contractEndDate" DATE,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "partners_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "academic_calendar" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "academicYearId" UUID,
    "eventType" "CalendarEventType" NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "titleAr" VARCHAR(255) DEFAULT '',
    "description" TEXT,
    "startDate" DATE NOT NULL,
    "endDate" DATE,
    "isRecurring" BOOLEAN NOT NULL DEFAULT false,
    "recurringRule" VARCHAR(255),
    "color" VARCHAR(50),
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "academic_calendar_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "buses" (
    "_id" UUID NOT NULL,
    "schoolId" UUID,
    "busNumber" VARCHAR(20) NOT NULL,
    "busDriverId" UUID,
    "capacity" INTEGER,
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "buses_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "busRoutes" (
    "_id" UUID NOT NULL,
    "schoolId" UUID,
    "name" VARCHAR(100) NOT NULL,
    "nameAr" VARCHAR(100) DEFAULT '',
    "busId" UUID,
    "description" TEXT,
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "busRoutes_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "studentBusRoutes" (
    "_id" UUID NOT NULL,
    "schoolId" UUID,
    "studentId" UUID,
    "busRouteId" UUID,
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "studentBusRoutes_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "curriculumFeedback" (
    "_id" UUID NOT NULL,
    "schoolId" UUID,
    "subjectId" UUID,
    "submittedBy" UUID,
    "feedback" TEXT,
    "rating" INTEGER,
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "curriculumFeedback_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "leaves" (
    "_id" UUID NOT NULL,
    "schoolId" UUID,
    "userId" UUID,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "leaveType" VARCHAR(50),
    "status" "LeaveStatus" DEFAULT 'Pending',
    "reason" TEXT,
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "leaves_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "salaries" (
    "_id" UUID NOT NULL,
    "schoolId" UUID,
    "userId" UUID,
    "amount" DECIMAL(10,2) NOT NULL,
    "paymentDate" DATE NOT NULL,
    "paymentMethod" "PaymentMethod",
    "remarks" TEXT,
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "salaries_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "teacherEvaluations" (
    "_id" UUID NOT NULL,
    "schoolId" UUID,
    "teacherId" UUID,
    "submittedBy" UUID,
    "evaluationDate" DATE NOT NULL,
    "rating" INTEGER,
    "comments" TEXT,
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "teacherEvaluations_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "borrowRecords" (
    "_id" UUID NOT NULL,
    "studentId" UUID,
    "schoolId" UUID,
    "bookId" UUID,
    "borrowDate" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "returnDate" TIMESTAMP(6),
    "status" VARCHAR(20),
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "borrowRecords_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "libraryBooks" (
    "_id" UUID NOT NULL,
    "schoolId" UUID,
    "title" VARCHAR(255) NOT NULL,
    "titleAr" VARCHAR(255) DEFAULT '',
    "author" VARCHAR(100),
    "authorAr" VARCHAR(100) DEFAULT '',
    "isbn" VARCHAR(50) NOT NULL,
    "available" BOOLEAN DEFAULT true,
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "libraryBooks_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "medicalRecords" (
    "_id" UUID NOT NULL,
    "studentId" UUID,
    "schoolId" UUID,
    "diagnosis" TEXT NOT NULL,
    "treatment" TEXT,
    "doctorName" VARCHAR(100),
    "doctorNameAr" VARCHAR(100) DEFAULT '',
    "date" DATE DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "medicalRecords_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "activities" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "nameAr" VARCHAR(255) DEFAULT '',
    "description" TEXT,
    "category" VARCHAR(100),
    "location" VARCHAR(255),
    "startDate" DATE,
    "endDate" DATE,
    "maxParticipants" INTEGER DEFAULT 30,
    "currentParticipants" INTEGER NOT NULL DEFAULT 0,
    "status" "ActivityStatus" NOT NULL DEFAULT 'Active',
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "activities_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "activityAttendance" (
    "_id" UUID NOT NULL,
    "activityId" UUID,
    "schoolId" UUID,
    "studentId" UUID,
    "date" DATE NOT NULL,
    "status" "AttendanceStatus",
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activityAttendance_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "activityFeedback" (
    "_id" UUID NOT NULL,
    "activityId" UUID,
    "schoolId" UUID,
    "studentId" UUID,
    "submittedBy" UUID,
    "feedback" TEXT,
    "rating" INTEGER,
    "submittedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activityFeedback_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "activityRegistrations" (
    "_id" UUID NOT NULL,
    "activityId" UUID,
    "schoolId" UUID,
    "studentId" UUID,
    "registeredAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "status" VARCHAR(20) DEFAULT 'registered',
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activityRegistrations_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "activitySupervisors" (
    "_id" UUID NOT NULL,
    "activityId" UUID,
    "schoolId" UUID,
    "teacherId" UUID,
    "role" VARCHAR(50) DEFAULT 'supervisor',
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activitySupervisors_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "app_usage_logs" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "screen" VARCHAR(255) NOT NULL,
    "action" VARCHAR(255) NOT NULL,
    "metadata" JSONB,
    "deviceInfo" JSONB,
    "sessionId" VARCHAR(255),
    "ipAddress" VARCHAR(50),
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "app_usage_logs_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "schoolModules" (
    "_id" UUID NOT NULL,
    "schoolId" UUID,
    "moduleName" VARCHAR(50),
    "moduleNameAr" VARCHAR(50) DEFAULT '',
    "enabled" BOOLEAN DEFAULT true,
    "enabledAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "disabledAt" TIMESTAMP(6),
    "createdAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "schoolModules_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "school_settings" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "academicYearStart" INTEGER NOT NULL DEFAULT 9,
    "weekStartDay" VARCHAR(20) NOT NULL DEFAULT 'Sunday',
    "timezone" VARCHAR(50) NOT NULL DEFAULT 'Asia/Riyadh',
    "locale" VARCHAR(10) NOT NULL DEFAULT 'ar-SA',
    "currency" VARCHAR(3) NOT NULL DEFAULT 'SAR',
    "dateFormat" VARCHAR(20) NOT NULL DEFAULT 'DD/MM/YYYY',
    "timeFormat" VARCHAR(20) NOT NULL DEFAULT 'hh:mm A',
    "enableAttendance" BOOLEAN NOT NULL DEFAULT true,
    "enableCafeteria" BOOLEAN NOT NULL DEFAULT true,
    "enableLibrary" BOOLEAN NOT NULL DEFAULT true,
    "enableTransport" BOOLEAN NOT NULL DEFAULT false,
    "enableActivities" BOOLEAN NOT NULL DEFAULT true,
    "enableChat" BOOLEAN NOT NULL DEFAULT true,
    "enableHomework" BOOLEAN NOT NULL DEFAULT true,
    "enableExams" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "school_settings_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "media_files" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "uploadedBy" UUID NOT NULL,
    "fileName" VARCHAR(255) NOT NULL,
    "fileType" "FileType" NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "mimeType" VARCHAR(100) NOT NULL,
    "storagePath" VARCHAR(500) NOT NULL,
    "thumbnail" VARCHAR(500),
    "isPublic" BOOLEAN NOT NULL DEFAULT false,
    "downloadCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "media_files_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "notification_templates" (
    "_id" UUID NOT NULL,
    "schoolId" UUID,
    "type" "NotificationType" NOT NULL,
    "titleEn" VARCHAR(255) NOT NULL,
    "titleAr" VARCHAR(255) NOT NULL,
    "bodyEn" TEXT NOT NULL,
    "bodyAr" TEXT NOT NULL,
    "variables" TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "notification_templates_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "uploads" (
    "_id" UUID NOT NULL,
    "schoolId" UUID,
    "fileName" VARCHAR(255) NOT NULL,
    "originalName" VARCHAR(255) NOT NULL,
    "mimeType" VARCHAR(100) NOT NULL,
    "size" INTEGER NOT NULL,
    "extension" VARCHAR(20) NOT NULL,
    "path" VARCHAR(500) NOT NULL,
    "url" VARCHAR(500) NOT NULL,
    "storageProvider" VARCHAR(50) NOT NULL DEFAULT 'local',
    "category" "FileCategory" NOT NULL DEFAULT 'Other',
    "accessLevel" "FileAccessLevel" NOT NULL DEFAULT 'Private',
    "relatedEntity" VARCHAR(50),
    "relatedEntityId" UUID,
    "width" INTEGER,
    "height" INTEGER,
    "thumbnailPath" VARCHAR(500),
    "thumbnailUrl" VARCHAR(500),
    "uploadedBy" UUID NOT NULL,
    "uploadedAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(6),
    "deletedBy" UUID,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "uploads_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "rate_limits" (
    "_id" UUID NOT NULL,
    "identifier" VARCHAR(100) NOT NULL,
    "endpoint" VARCHAR(100) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 1,
    "windowStart" TIMESTAMP(6) NOT NULL,
    "blockedUntil" TIMESTAMP(6),
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rate_limits_pkey" PRIMARY KEY ("_id")
);

-- CreateIndex
CREATE INDEX "idx_schools_active" ON "schools"("status", "isDeleted");

-- CreateIndex
CREATE UNIQUE INDEX "idx_schools_name_type" ON "schools"("name", "type");

-- CreateIndex
CREATE INDEX "idx_audit_action" ON "auditLogs"("action");

-- CreateIndex
CREATE INDEX "idx_audit_category_date" ON "auditLogs"("category", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "idx_audit_severity" ON "auditLogs"("severity", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "idx_audit_user_date" ON "auditLogs"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "idx_failed_email_date" ON "failedLogins"("email", "attemptedAt" DESC);

-- CreateIndex
CREATE INDEX "idx_failed_ip_date" ON "failedLogins"("ipAddress", "attemptedAt" DESC);

-- CreateIndex
CREATE INDEX "idx_failed_reason" ON "failedLogins"("failureReason");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_name_key" ON "permissions"("name");

-- CreateIndex
CREATE UNIQUE INDEX "refreshTokens_token_key" ON "refreshTokens"("token");

-- CreateIndex
CREATE INDEX "idx_refresh_tokens_token" ON "refreshTokens"("token");

-- CreateIndex
CREATE INDEX "idx_refresh_tokens_user_expires" ON "refreshTokens"("userId", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "roles_name_key" ON "roles"("name");

-- CreateIndex
CREATE INDEX "idx_roles_active" ON "roles"("isDeleted");

-- CreateIndex
CREATE INDEX "idx_roles_name" ON "roles"("name");

-- CreateIndex
CREATE INDEX "idx_user_permissions_user" ON "userPermissions"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "unique_user_permission" ON "userPermissions"("userId", "permissionId");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "idx_users_email" ON "users"("email");

-- CreateIndex
CREATE INDEX "idx_users_fullName" ON "users"("fullName");

-- CreateIndex
CREATE INDEX "idx_users_school_role" ON "users"("schoolId", "roleId");

-- CreateIndex
CREATE INDEX "idx_users_status_deleted" ON "users"("status", "isDeleted");

-- CreateIndex
CREATE UNIQUE INDEX "verificationTokens_token_key" ON "verificationTokens"("token");

-- CreateIndex
CREATE INDEX "idx_verification_tokens_expires" ON "verificationTokens"("expiresAt");

-- CreateIndex
CREATE INDEX "idx_verification_tokens_token" ON "verificationTokens"("token");

-- CreateIndex
CREATE INDEX "idx_verification_tokens_user_type" ON "verificationTokens"("userId", "tokenType");

-- CreateIndex
CREATE UNIQUE INDEX "loginHistory_sessionId_key" ON "loginHistory"("sessionId");

-- CreateIndex
CREATE INDEX "idx_login_history_email_date" ON "loginHistory"("email", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "idx_login_history_ip_date" ON "loginHistory"("ipAddress", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "idx_login_history_reason" ON "loginHistory"("failureReason");

-- CreateIndex
CREATE INDEX "idx_parents_user_school" ON "parents"("userId", "schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "unique_parent_user_school" ON "parents"("userId", "schoolId");

-- CreateIndex
CREATE INDEX "idx_parent_students_parent" ON "parentStudents"("parentId");

-- CreateIndex
CREATE INDEX "idx_parent_students_student" ON "parentStudents"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "unique_parent_student" ON "parentStudents"("parentId", "studentId");

-- CreateIndex
CREATE INDEX "idx_staff_user_school" ON "staff"("userId", "schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "unique_staff_user_school" ON "staff"("userId", "schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "students_userId_key" ON "students"("userId");

-- CreateIndex
CREATE INDEX "idx_students_school_class" ON "students"("schoolId", "classId");

-- CreateIndex
CREATE INDEX "idx_students_status" ON "students"("status");

-- CreateIndex
CREATE INDEX "idx_students_user" ON "students"("userId");

-- CreateIndex
CREATE INDEX "idx_teachers_user_school" ON "teachers"("userId", "schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "unique_teacher_user_school" ON "teachers"("userId", "schoolId");

-- CreateIndex
CREATE INDEX "idx_academic_years_school_status" ON "academicYears"("schoolId", "status");

-- CreateIndex
CREATE INDEX "idx_class_attendance_student_date" ON "classAttendance"("studentId", "date");

-- CreateIndex
CREATE INDEX "idx_class_attendance_timetable_date" ON "classAttendance"("timetableId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "unique_student_class_attendance" ON "classAttendance"("timetableId", "studentId", "date");

-- CreateIndex
CREATE INDEX "idx_classes_school_grade" ON "classes"("schoolId", "gradeLevelId");

-- CreateIndex
CREATE INDEX "idx_classes_active" ON "classes"("schoolId", "isDeleted");

-- CreateIndex
CREATE UNIQUE INDEX "unique_class_name_school" ON "classes"("name", "schoolId");

-- CreateIndex
CREATE INDEX "idx_class_subjects_class" ON "classSubjects"("classId");

-- CreateIndex
CREATE INDEX "idx_class_subjects_teacher" ON "classSubjects"("teacherId");

-- CreateIndex
CREATE UNIQUE INDEX "unique_class_subject" ON "classSubjects"("classId", "subjectId");

-- CreateIndex
CREATE INDEX "idx_grade_levels_active" ON "gradeLevels"("schoolId", "isDeleted");

-- CreateIndex
CREATE UNIQUE INDEX "idx_grade_levels_school_code" ON "gradeLevels"("schoolId", "code");

-- CreateIndex
CREATE INDEX "idx_student_academic_years_student_year" ON "studentAcademicYears"("studentId", "academicYearId");

-- CreateIndex
CREATE UNIQUE INDEX "unique_student_year" ON "studentAcademicYears"("studentId", "academicYearId");

-- CreateIndex
CREATE INDEX "idx_student_subjects_lookup" ON "studentSubjects"("schoolId", "studentId", "academicYearId");

-- CreateIndex
CREATE INDEX "idx_student_subjects_subject" ON "studentSubjects"("subjectId");

-- CreateIndex
CREATE INDEX "idx_subjects_school_name" ON "subjects"("schoolId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "unique_subject_school_code" ON "subjects"("schoolId", "code");

-- CreateIndex
CREATE INDEX "idx_timetables_class_day" ON "timetables"("classId", "dayOfWeek");

-- CreateIndex
CREATE INDEX "idx_timetables_teacher_day" ON "timetables"("teacherId", "dayOfWeek");

-- CreateIndex
CREATE INDEX "idx_attendance_daily" ON "attendance"("schoolId", "studentId", "timestamp");

-- CreateIndex
CREATE INDEX "idx_attendance_date_range" ON "attendance"("timestamp" DESC);

-- CreateIndex
CREATE INDEX "idx_attendance_device" ON "attendance"("deviceId");

-- CreateIndex
CREATE UNIQUE INDEX "devices_deviceUid_key" ON "devices"("deviceUid");

-- CreateIndex
CREATE INDEX "idx_devices_school_type" ON "devices"("schoolId", "locationType");

-- CreateIndex
CREATE INDEX "idx_device_activation" ON "nfc_device_activation"("deviceId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "nfcTags_tagUid_key" ON "nfcTags"("tagUid");

-- CreateIndex
CREATE INDEX "idx_nfc_tags_student" ON "nfcTags"("studentId");

-- CreateIndex
CREATE INDEX "idx_announcements_school_date" ON "announcements"("schoolId", "date" DESC);

-- CreateIndex
CREATE INDEX "idx_events_school_start" ON "events"("schoolId", "startTime");

-- CreateIndex
CREATE INDEX "idx_messages_school_sent" ON "messages"("schoolId", "sentAt" DESC);

-- CreateIndex
CREATE INDEX "idx_messages_sender_receiver" ON "messages"("senderId", "receiverId");

-- CreateIndex
CREATE INDEX "idx_user_notif_read" ON "user_notifications"("userId", "isRead", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "idx_school_notif_type" ON "user_notifications"("schoolId", "type", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "idx_notif_scheduled" ON "user_notifications"("scheduledFor");

-- CreateIndex
CREATE INDEX "idx_member_user_active" ON "chat_members"("userId", "leftAt");

-- CreateIndex
CREATE INDEX "idx_member_chat_active" ON "chat_members"("chatId", "leftAt");

-- CreateIndex
CREATE UNIQUE INDEX "unique_chat_member" ON "chat_members"("chatId", "userId");

-- CreateIndex
CREATE INDEX "idx_msg_chat_time" ON "chat_messages"("chatId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "idx_msg_sender_time" ON "chat_messages"("senderId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "idx_chat_school_active" ON "chats"("schoolId", "isActive");

-- CreateIndex
CREATE INDEX "idx_exam_class_date" ON "exams"("classId", "examDate" ASC);

-- CreateIndex
CREATE INDEX "idx_exam_subject_date" ON "exams"("subjectId", "examDate");

-- CreateIndex
CREATE INDEX "idx_homework_class_due" ON "homework"("classId", "dueDate" ASC);

-- CreateIndex
CREATE INDEX "idx_homework_teacher_due" ON "homework"("teacherId", "dueDate");

-- CreateIndex
CREATE INDEX "idx_submission_student" ON "homework_submissions"("studentId", "submittedAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "unique_homework_student" ON "homework_submissions"("homeworkId", "studentId");

-- CreateIndex
CREATE INDEX "idx_grades_student_year" ON "grades"("studentId", "academicYearId");

-- CreateIndex
CREATE INDEX "idx_grades_subject_teacher" ON "grades"("subjectId", "teacherId");

-- CreateIndex
CREATE UNIQUE INDEX "unique_student_subject_exam" ON "grades"("studentId", "subjectId", "academicYearId", "examType");

-- CreateIndex
CREATE INDEX "idx_grading_scale_items_scale" ON "gradingScaleItems"("gradingScaleId");

-- CreateIndex
CREATE INDEX "idx_absence_student_date" ON "absence_requests"("studentId", "fromDate" DESC);

-- CreateIndex
CREATE INDEX "idx_absence_status" ON "absence_requests"("status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "idx_complaint_student" ON "complaint_box"("studentId", "status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "idx_complaint_status_type" ON "complaint_box"("status", "type");

-- CreateIndex
CREATE INDEX "idx_material_subject" ON "subject_materials"("subjectId", "isVisible", "uploadedAt" DESC);

-- CreateIndex
CREATE INDEX "idx_material_teacher" ON "subject_materials"("teacherId");

-- CreateIndex
CREATE INDEX "idx_note_student_date" ON "teacher_notes"("studentId", "date" DESC);

-- CreateIndex
CREATE INDEX "idx_note_teacher_date" ON "teacher_notes"("teacherId", "date" DESC);

-- CreateIndex
CREATE INDEX "idx_cafeteria_items_category" ON "cafeteriaItems"("category");

-- CreateIndex
CREATE INDEX "idx_cafeteria_items_school_status" ON "cafeteriaItems"("schoolId", "status");

-- CreateIndex
CREATE INDEX "idx_cafeteria_order_items_order" ON "cafeteriaOrderItems"("orderId");

-- CreateIndex
CREATE INDEX "idx_cafeteria_orders_status" ON "cafeteriaOrders"("status");

-- CreateIndex
CREATE INDEX "idx_cafeteria_orders_student" ON "cafeteriaOrders"("studentId");

-- CreateIndex
CREATE INDEX "idx_restriction_student_type" ON "student_restrictions"("studentId", "restrictionType");

-- CreateIndex
CREATE UNIQUE INDEX "unique_student_item_restriction" ON "student_restrictions"("studentId", "itemId");

-- CreateIndex
CREATE UNIQUE INDEX "idx_student_wallets_student" ON "studentWallets"("studentId");

-- CreateIndex
CREATE INDEX "idx_wallet_transactions_wallet_date" ON "walletTransactions"("walletId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "idx_wallet_transactions_type" ON "walletTransactions"("schoolId", "transactionType");

-- CreateIndex
CREATE INDEX "idx_online_payments_status" ON "onlinePayments"("schoolId", "status");

-- CreateIndex
CREATE INDEX "idx_online_payments_wallet" ON "onlinePayments"("walletId");

-- CreateIndex
CREATE INDEX "idx_student_fees_status" ON "studentFees"("status");

-- CreateIndex
CREATE INDEX "idx_student_fees_student_due" ON "studentFees"("studentId", "dueDate");

-- CreateIndex
CREATE INDEX "idx_student_fees_school_status" ON "studentFees"("schoolId", "status", "dueDate");

-- CreateIndex
CREATE INDEX "idx_redemption_offer" ON "offer_redemptions"("offerId", "redeemedAt" DESC);

-- CreateIndex
CREATE INDEX "idx_redemption_student" ON "offer_redemptions"("studentId", "redeemedAt" DESC);

-- CreateIndex
CREATE INDEX "idx_offer_partner" ON "partner_offers"("partnerId", "isActive", "validUntil" DESC);

-- CreateIndex
CREATE INDEX "idx_offer_school" ON "partner_offers"("schoolId", "isActive", "validUntil" DESC);

-- CreateIndex
CREATE INDEX "idx_partner_school_status" ON "partners"("schoolId", "status");

-- CreateIndex
CREATE INDEX "idx_calendar_school_date" ON "academic_calendar"("schoolId", "startDate" ASC);

-- CreateIndex
CREATE INDEX "idx_calendar_type_date" ON "academic_calendar"("eventType", "startDate");

-- CreateIndex
CREATE UNIQUE INDEX "idx_buses_school_number" ON "buses"("schoolId", "busNumber");

-- CreateIndex
CREATE INDEX "idx_bus_routes_school_bus" ON "busRoutes"("schoolId", "busId");

-- CreateIndex
CREATE INDEX "idx_student_bus_routes_school_student" ON "studentBusRoutes"("schoolId", "studentId");

-- CreateIndex
CREATE UNIQUE INDEX "unique_student_bus_route" ON "studentBusRoutes"("studentId", "busRouteId");

-- CreateIndex
CREATE INDEX "idx_curriculum_feedback_school_subject" ON "curriculumFeedback"("schoolId", "subjectId");

-- CreateIndex
CREATE INDEX "idx_leaves_date_status" ON "leaves"("startDate", "endDate", "status");

-- CreateIndex
CREATE INDEX "idx_leaves_school_user" ON "leaves"("schoolId", "userId");

-- CreateIndex
CREATE INDEX "idx_salaries_date" ON "salaries"("paymentDate");

-- CreateIndex
CREATE INDEX "idx_salaries_school_user" ON "salaries"("schoolId", "userId");

-- CreateIndex
CREATE INDEX "idx_teacher_evaluations_date" ON "teacherEvaluations"("evaluationDate" DESC);

-- CreateIndex
CREATE INDEX "idx_teacher_evaluations_school_teacher" ON "teacherEvaluations"("schoolId", "teacherId");

-- CreateIndex
CREATE INDEX "idx_borrow_records_book" ON "borrowRecords"("bookId");

-- CreateIndex
CREATE INDEX "idx_borrow_records_status_date" ON "borrowRecords"("status", "borrowDate");

-- CreateIndex
CREATE INDEX "idx_borrow_records_student" ON "borrowRecords"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "libraryBooks_isbn_key" ON "libraryBooks"("isbn");

-- CreateIndex
CREATE INDEX "idx_library_books_author" ON "libraryBooks"("author");

-- CreateIndex
CREATE INDEX "idx_library_books_title" ON "libraryBooks"("title");

-- CreateIndex
CREATE INDEX "idx_medical_records_student_date" ON "medicalRecords"("studentId", "date" DESC);

-- CreateIndex
CREATE INDEX "idx_activities_date" ON "activities"("startDate", "endDate");

-- CreateIndex
CREATE INDEX "idx_activities_school_status" ON "activities"("schoolId", "status");

-- CreateIndex
CREATE INDEX "idx_activity_attendance_activity_date" ON "activityAttendance"("activityId", "date");

-- CreateIndex
CREATE INDEX "idx_activity_feedback_activity" ON "activityFeedback"("activityId");

-- CreateIndex
CREATE INDEX "idx_activity_registrations_student" ON "activityRegistrations"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "unique_student_activity" ON "activityRegistrations"("activityId", "studentId");

-- CreateIndex
CREATE INDEX "idx_activity_supervisors_activity" ON "activitySupervisors"("activityId");

-- CreateIndex
CREATE INDEX "idx_usage_user_time" ON "app_usage_logs"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "idx_usage_school_screen" ON "app_usage_logs"("schoolId", "screen", "createdAt");

-- CreateIndex
CREATE INDEX "idx_SchoolModule_school" ON "schoolModules"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "unique_school_module" ON "schoolModules"("schoolId", "moduleName");

-- CreateIndex
CREATE UNIQUE INDEX "school_settings_schoolId_key" ON "school_settings"("schoolId");

-- CreateIndex
CREATE INDEX "idx_media_school_type" ON "media_files"("schoolId", "fileType");

-- CreateIndex
CREATE INDEX "idx_media_uploader" ON "media_files"("uploadedBy");

-- CreateIndex
CREATE INDEX "idx_template_school_type" ON "notification_templates"("schoolId", "type", "isActive");

-- CreateIndex
CREATE INDEX "idx_uploads_school_category" ON "uploads"("schoolId", "category", "isDeleted");

-- CreateIndex
CREATE INDEX "idx_uploads_related_entity" ON "uploads"("relatedEntity", "relatedEntityId");

-- CreateIndex
CREATE INDEX "idx_uploads_uploader" ON "uploads"("uploadedBy", "uploadedAt");

-- CreateIndex
CREATE INDEX "idx_uploads_access" ON "uploads"("category", "accessLevel");

-- CreateIndex
CREATE INDEX "idx_rate_limit_blocked" ON "rate_limits"("identifier", "blockedUntil");

-- CreateIndex
CREATE INDEX "idx_rate_limit_window" ON "rate_limits"("windowStart");

-- CreateIndex
CREATE UNIQUE INDEX "unique_rate_limit" ON "rate_limits"("identifier", "endpoint", "windowStart");

-- AddForeignKey
ALTER TABLE "auditLogs" ADD CONSTRAINT "auditLogs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "refreshTokens" ADD CONSTRAINT "refreshTokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "userPermissions" ADD CONSTRAINT "userPermissions_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "permissions"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "userPermissions" ADD CONSTRAINT "userPermissions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "roles"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_updatedBy_fkey" FOREIGN KEY ("updatedBy") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "verificationTokens" ADD CONSTRAINT "verificationTokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "loginHistory" ADD CONSTRAINT "loginHistory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parents" ADD CONSTRAINT "parents_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "parents" ADD CONSTRAINT "parents_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "parentStudents" ADD CONSTRAINT "parentStudents_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "users"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "parentStudents" ADD CONSTRAINT "parentStudents_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "parentStudents" ADD CONSTRAINT "parentStudents_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "staff" ADD CONSTRAINT "staff_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "staff" ADD CONSTRAINT "staff_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "students" ADD CONSTRAINT "students_classId_fkey" FOREIGN KEY ("classId") REFERENCES "classes"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "students" ADD CONSTRAINT "students_gradeLevelId_fkey" FOREIGN KEY ("gradeLevelId") REFERENCES "gradeLevels"("_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "students" ADD CONSTRAINT "students_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "students" ADD CONSTRAINT "students_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "teachers" ADD CONSTRAINT "teachers_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "teachers" ADD CONSTRAINT "teachers_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "academicYears" ADD CONSTRAINT "academicYears_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "classAttendance" ADD CONSTRAINT "classAttendance_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "classAttendance" ADD CONSTRAINT "classAttendance_timetableId_fkey" FOREIGN KEY ("timetableId") REFERENCES "timetables"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "classes" ADD CONSTRAINT "classes_gradeLevelId_fkey" FOREIGN KEY ("gradeLevelId") REFERENCES "gradeLevels"("_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "classes" ADD CONSTRAINT "classes_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "classSubjects" ADD CONSTRAINT "classSubjects_classId_fkey" FOREIGN KEY ("classId") REFERENCES "classes"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "classSubjects" ADD CONSTRAINT "classSubjects_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "classSubjects" ADD CONSTRAINT "classSubjects_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "subjects"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "classSubjects" ADD CONSTRAINT "classSubjects_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "users"("_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "gradeLevels" ADD CONSTRAINT "gradeLevels_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "studentAcademicYears" ADD CONSTRAINT "studentAcademicYears_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "academicYears"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "studentAcademicYears" ADD CONSTRAINT "studentAcademicYears_classId_fkey" FOREIGN KEY ("classId") REFERENCES "classes"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "studentAcademicYears" ADD CONSTRAINT "studentAcademicYears_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "studentAcademicYears" ADD CONSTRAINT "studentAcademicYears_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "studentSubjects" ADD CONSTRAINT "studentSubjects_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "academicYears"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "studentSubjects" ADD CONSTRAINT "studentSubjects_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "studentSubjects" ADD CONSTRAINT "studentSubjects_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "studentSubjects" ADD CONSTRAINT "studentSubjects_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "subjects"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "subjects" ADD CONSTRAINT "subjects_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "timetables" ADD CONSTRAINT "timetables_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "academicYears"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "timetables" ADD CONSTRAINT "timetables_classId_fkey" FOREIGN KEY ("classId") REFERENCES "classes"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "timetables" ADD CONSTRAINT "timetables_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "timetables" ADD CONSTRAINT "timetables_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "subjects"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "timetables" ADD CONSTRAINT "timetables_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "devices"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "devices" ADD CONSTRAINT "devices_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "nfc_device_activation" ADD CONSTRAINT "nfc_device_activation_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nfc_device_activation" ADD CONSTRAINT "nfc_device_activation_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "devices"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nfc_device_activation" ADD CONSTRAINT "nfc_device_activation_activatedBy_fkey" FOREIGN KEY ("activatedBy") REFERENCES "users"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nfcTags" ADD CONSTRAINT "nfcTags_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "nfcTags" ADD CONSTRAINT "nfcTags_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_receiverId_fkey" FOREIGN KEY ("receiverId") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "user_notifications" ADD CONSTRAINT "user_notifications_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_notifications" ADD CONSTRAINT "user_notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_members" ADD CONSTRAINT "chat_members_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_members" ADD CONSTRAINT "chat_members_chatId_fkey" FOREIGN KEY ("chatId") REFERENCES "chats"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_members" ADD CONSTRAINT "chat_members_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_chatId_fkey" FOREIGN KEY ("chatId") REFERENCES "chats"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "users"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_replyToId_fkey" FOREIGN KEY ("replyToId") REFERENCES "chat_messages"("_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chats" ADD CONSTRAINT "chats_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chats" ADD CONSTRAINT "chats_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "users"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exams" ADD CONSTRAINT "exams_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exams" ADD CONSTRAINT "exams_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "subjects"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exams" ADD CONSTRAINT "exams_classId_fkey" FOREIGN KEY ("classId") REFERENCES "classes"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exams" ADD CONSTRAINT "exams_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "academicYears"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homework" ADD CONSTRAINT "homework_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homework" ADD CONSTRAINT "homework_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "subjects"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homework" ADD CONSTRAINT "homework_classId_fkey" FOREIGN KEY ("classId") REFERENCES "classes"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homework" ADD CONSTRAINT "homework_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "teachers"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homework_submissions" ADD CONSTRAINT "homework_submissions_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homework_submissions" ADD CONSTRAINT "homework_submissions_homeworkId_fkey" FOREIGN KEY ("homeworkId") REFERENCES "homework"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homework_submissions" ADD CONSTRAINT "homework_submissions_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homework_submissions" ADD CONSTRAINT "homework_submissions_gradedBy_fkey" FOREIGN KEY ("gradedBy") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grades" ADD CONSTRAINT "grades_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "academicYears"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "grades" ADD CONSTRAINT "grades_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "grades" ADD CONSTRAINT "grades_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "grades" ADD CONSTRAINT "grades_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "subjects"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "grades" ADD CONSTRAINT "grades_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "gradingScaleItems" ADD CONSTRAINT "gradingScaleItems_gradingScaleId_fkey" FOREIGN KEY ("gradingScaleId") REFERENCES "gradingScales"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "gradingScaleItems" ADD CONSTRAINT "gradingScaleItems_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "gradingScales" ADD CONSTRAINT "gradingScales_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "absence_requests" ADD CONSTRAINT "absence_requests_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "absence_requests" ADD CONSTRAINT "absence_requests_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "absence_requests" ADD CONSTRAINT "absence_requests_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "parents"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "absence_requests" ADD CONSTRAINT "absence_requests_reviewedBy_fkey" FOREIGN KEY ("reviewedBy") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_box" ADD CONSTRAINT "complaint_box_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_box" ADD CONSTRAINT "complaint_box_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_box" ADD CONSTRAINT "complaint_box_respondedBy_fkey" FOREIGN KEY ("respondedBy") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subject_materials" ADD CONSTRAINT "subject_materials_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subject_materials" ADD CONSTRAINT "subject_materials_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "subjects"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subject_materials" ADD CONSTRAINT "subject_materials_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "teachers"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_notes" ADD CONSTRAINT "teacher_notes_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_notes" ADD CONSTRAINT "teacher_notes_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_notes" ADD CONSTRAINT "teacher_notes_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "teachers"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cafeteriaItems" ADD CONSTRAINT "cafeteriaItems_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "cafeteriaOrderItems" ADD CONSTRAINT "cafeteriaOrderItems_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "cafeteriaItems"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "cafeteriaOrderItems" ADD CONSTRAINT "cafeteriaOrderItems_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "cafeteriaOrders"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "cafeteriaOrderItems" ADD CONSTRAINT "cafeteriaOrderItems_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "cafeteriaOrders" ADD CONSTRAINT "cafeteriaOrders_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "cafeteriaOrders" ADD CONSTRAINT "cafeteriaOrders_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "student_restrictions" ADD CONSTRAINT "student_restrictions_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_restrictions" ADD CONSTRAINT "student_restrictions_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_restrictions" ADD CONSTRAINT "student_restrictions_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "cafeteriaItems"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_restrictions" ADD CONSTRAINT "student_restrictions_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "users"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "studentWallets" ADD CONSTRAINT "studentWallets_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "studentWallets" ADD CONSTRAINT "studentWallets_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "walletTransactions" ADD CONSTRAINT "walletTransactions_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "walletTransactions" ADD CONSTRAINT "walletTransactions_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "studentWallets"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "onlinePayments" ADD CONSTRAINT "onlinePayments_feeId_fkey" FOREIGN KEY ("feeId") REFERENCES "studentFees"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "onlinePayments" ADD CONSTRAINT "onlinePayments_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "onlinePayments" ADD CONSTRAINT "onlinePayments_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "studentWallets"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "studentFees" ADD CONSTRAINT "studentFees_paidBy_fkey" FOREIGN KEY ("paidBy") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "studentFees" ADD CONSTRAINT "studentFees_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "studentFees" ADD CONSTRAINT "studentFees_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "offer_redemptions" ADD CONSTRAINT "offer_redemptions_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offer_redemptions" ADD CONSTRAINT "offer_redemptions_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "partner_offers"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offer_redemptions" ADD CONSTRAINT "offer_redemptions_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_offers" ADD CONSTRAINT "partner_offers_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_offers" ADD CONSTRAINT "partner_offers_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "partners"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partners" ADD CONSTRAINT "partners_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partners" ADD CONSTRAINT "partners_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academic_calendar" ADD CONSTRAINT "academic_calendar_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academic_calendar" ADD CONSTRAINT "academic_calendar_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "academicYears"("_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "buses" ADD CONSTRAINT "buses_busDriverId_fkey" FOREIGN KEY ("busDriverId") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "buses" ADD CONSTRAINT "buses_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "busRoutes" ADD CONSTRAINT "busRoutes_busId_fkey" FOREIGN KEY ("busId") REFERENCES "buses"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "busRoutes" ADD CONSTRAINT "busRoutes_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "studentBusRoutes" ADD CONSTRAINT "studentBusRoutes_busRouteId_fkey" FOREIGN KEY ("busRouteId") REFERENCES "busRoutes"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "studentBusRoutes" ADD CONSTRAINT "studentBusRoutes_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "studentBusRoutes" ADD CONSTRAINT "studentBusRoutes_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "curriculumFeedback" ADD CONSTRAINT "curriculumFeedback_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "curriculumFeedback" ADD CONSTRAINT "curriculumFeedback_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "subjects"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "curriculumFeedback" ADD CONSTRAINT "curriculumFeedback_submittedBy_fkey" FOREIGN KEY ("submittedBy") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "leaves" ADD CONSTRAINT "leaves_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "leaves" ADD CONSTRAINT "leaves_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "salaries" ADD CONSTRAINT "salaries_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "salaries" ADD CONSTRAINT "salaries_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "teacherEvaluations" ADD CONSTRAINT "teacherEvaluations_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "teacherEvaluations" ADD CONSTRAINT "teacherEvaluations_submittedBy_fkey" FOREIGN KEY ("submittedBy") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "teacherEvaluations" ADD CONSTRAINT "teacherEvaluations_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "users"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "borrowRecords" ADD CONSTRAINT "borrowRecords_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "libraryBooks"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "borrowRecords" ADD CONSTRAINT "borrowRecords_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "borrowRecords" ADD CONSTRAINT "borrowRecords_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "libraryBooks" ADD CONSTRAINT "libraryBooks_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "medicalRecords" ADD CONSTRAINT "medicalRecords_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "medicalRecords" ADD CONSTRAINT "medicalRecords_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "activityAttendance" ADD CONSTRAINT "activityAttendance_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "activities"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "activityAttendance" ADD CONSTRAINT "activityAttendance_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "activityAttendance" ADD CONSTRAINT "activityAttendance_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "activityFeedback" ADD CONSTRAINT "activityFeedback_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "activities"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "activityFeedback" ADD CONSTRAINT "activityFeedback_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "activityFeedback" ADD CONSTRAINT "activityFeedback_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "activityFeedback" ADD CONSTRAINT "activityFeedback_submittedBy_fkey" FOREIGN KEY ("submittedBy") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "activityRegistrations" ADD CONSTRAINT "activityRegistrations_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "activities"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "activityRegistrations" ADD CONSTRAINT "activityRegistrations_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "activityRegistrations" ADD CONSTRAINT "activityRegistrations_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "activitySupervisors" ADD CONSTRAINT "activitySupervisors_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "activities"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "activitySupervisors" ADD CONSTRAINT "activitySupervisors_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "activitySupervisors" ADD CONSTRAINT "activitySupervisors_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "app_usage_logs" ADD CONSTRAINT "app_usage_logs_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "app_usage_logs" ADD CONSTRAINT "app_usage_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schoolModules" ADD CONSTRAINT "schoolModules_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_settings" ADD CONSTRAINT "school_settings_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_files" ADD CONSTRAINT "media_files_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_files" ADD CONSTRAINT "media_files_uploadedBy_fkey" FOREIGN KEY ("uploadedBy") REFERENCES "users"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_templates" ADD CONSTRAINT "notification_templates_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "uploads" ADD CONSTRAINT "uploads_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "uploads" ADD CONSTRAINT "uploads_uploadedBy_fkey" FOREIGN KEY ("uploadedBy") REFERENCES "users"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "uploads" ADD CONSTRAINT "uploads_deletedBy_fkey" FOREIGN KEY ("deletedBy") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE CASCADE;
