/**
 * ============================================================================
 * School Management System - API Configuration
 * ============================================================================
 *
 * Complete API endpoints mapping for the NestJS backend.
 * Organized by module following the backend structure.
 *
 * @module api
 * @version 2.0.0 - Refactored for School Management System
 */

// ============================================
// API Base URL
// ============================================
export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

// ============================================
// API Endpoints
// ============================================
export const API_ENDPOINTS = {
  // ==========================================
  // Authentication & Authorization
  // ==========================================
  auth: {
    login: "/auth/login",
    register: "/auth/register",
    logout: "/auth/logout",
    refresh: "/auth/refresh",
    me: "/auth/me",
    changePassword: "/auth/change-password",
    forgotPassword: "/auth/forgot-password",
    resetPassword: "/auth/reset-password",
    verifyEmail: "/auth/verify-email",
    requestVerification: "/auth/request-verification",
  },

  // ==========================================
  // Schools Management (Multi-tenant)
  // ==========================================
  schools: {
    list: "/schools",
    create: "/schools",
    get: (id: string) => `/schools/${id}`,
    update: (id: string) => `/schools/${id}`,
    delete: (id: string) => `/schools/${id}`,
    archive: (id: string) => `/schools/${id}/archive`,
    restore: (id: string) => `/schools/${id}/restore`,
    stats: (id: string) => `/schools/${id}/stats`,
    settings: (id: string) => `/schools/${id}/settings`,
  },

  // ==========================================
  // Users Management
  // ==========================================
  users: {
    list: "/users",
    create: "/users",
    get: (id: string) => `/users/${id}`,
    update: (id: string) => `/users/${id}`,
    delete: (id: string) => `/users/${id}`,
    archive: (id: string) => `/users/${id}/archive`,
    restore: (id: string) => `/users/${id}/restore`,
    resetPassword: (id: string) => `/users/${id}/reset-password`,
    changeRole: (id: string) => `/users/${id}/role`,
    permissions: (id: string) => `/users/${id}/permissions`,
  },

  // ==========================================
  // Students Module
  // ==========================================
  students: {
    list: "/students",
    create: "/students",
    get: (id: string) => `/students/${id}`,
    update: (id: string) => `/students/${id}`,
    delete: (id: string) => `/students/${id}`,
    archive: (id: string) => `/students/${id}/archive`,
    restore: (id: string) => `/students/${id}/restore`,
    enrollment: (id: string) => `/students/${id}/enrollment`,
    documents: (id: string) => `/students/${id}/documents`,
    grades: (id: string) => `/students/${id}/grades`,
    attendance: (id: string) => `/students/${id}/attendance`,
    fees: (id: string) => `/students/${id}/fees`,
    medical: (id: string) => `/students/${id}/medical`,
    transport: (id: string) => `/students/${id}/transport`,
    byClass: (classId: string) => `/students/class/${classId}`,
    search: "/students/search",
    stats: "/students/stats",
  },

  // ==========================================
  // Teachers Module
  // ==========================================
  teachers: {
    list: "/teachers",
    create: "/teachers",
    get: (id: string) => `/teachers/${id}`,
    update: (id: string) => `/teachers/${id}`,
    delete: (id: string) => `/teachers/${id}`,
    archive: (id: string) => `/teachers/${id}/archive`,
    restore: (id: string) => `/teachers/${id}/restore`,
    classes: (id: string) => `/teachers/${id}/classes`,
    subjects: (id: string) => `/teachers/${id}/subjects`,
    schedule: (id: string) => `/teachers/${id}/schedule`,
    documents: (id: string) => `/teachers/${id}/documents`,
    attendance: (id: string) => `/teachers/${id}/attendance`,
    search: "/teachers/search",
  },

  // ==========================================
  // Parents Module
  // ==========================================
  parents: {
    list: "/parents",
    create: "/parents",
    get: (id: string) => `/parents/${id}`,
    update: (id: string) => `/parents/${id}`,
    delete: (id: string) => `/parents/${id}`,
    archive: (id: string) => `/parents/${id}/archive`,
    restore: (id: string) => `/parents/${id}/restore`,
    children: (id: string) => `/parents/${id}/children`,
    linkChild: (id: string) => `/parents/${id}/link-child`,
    search: "/parents/search",
  },

  // ==========================================
  // Staff Module
  // ==========================================
  staff: {
    list: "/staff",
    create: "/staff",
    get: (id: string) => `/staff/${id}`,
    update: (id: string) => `/staff/${id}`,
    delete: (id: string) => `/staff/${id}`,
    archive: (id: string) => `/staff/${id}/archive`,
    restore: (id: string) => `/staff/${id}/restore`,
    attendance: (id: string) => `/staff/${id}/attendance`,
    schedule: (id: string) => `/staff/${id}/schedule`,
    byDepartment: (deptId: string) => `/staff/department/${deptId}`,
  },

  // ==========================================
  // Classes Module
  // ==========================================
  classes: {
    list: "/classes",
    create: "/classes",
    get: (id: string) => `/classes/${id}`,
    update: (id: string) => `/classes/${id}`,
    delete: (id: string) => `/classes/${id}`,
    archive: (id: string) => `/classes/${id}/archive`,
    restore: (id: string) => `/classes/${id}/restore`,
    students: (id: string) => `/classes/${id}/students`,
    teachers: (id: string) => `/classes/${id}/teachers`,
    subjects: (id: string) => `/classes/${id}/subjects`,
    timetable: (id: string) => `/classes/${id}/timetable`,
    attendance: (id: string) => `/classes/${id}/attendance`,
    assignStudent: (id: string) => `/classes/${id}/assign-student`,
    removeStudent: (id: string) => `/classes/${id}/remove-student`,
  },

  // ==========================================
  // Subjects Module
  // ==========================================
  subjects: {
    list: "/subjects",
    create: "/subjects",
    get: (id: string) => `/subjects/${id}`,
    update: (id: string) => `/subjects/${id}`,
    delete: (id: string) => `/subjects/${id}`,
    archive: (id: string) => `/subjects/${id}/archive`,
    restore: (id: string) => `/subjects/${id}/restore`,
    teachers: (id: string) => `/subjects/${id}/teachers`,
    classes: (id: string) => `/subjects/${id}/classes`,
    curriculum: (id: string) => `/subjects/${id}/curriculum`,
  },

  // ==========================================
  // Class-Subjects Assignment
  // ==========================================
  classSubjects: {
    list: "/class-subjects",
    create: "/class-subjects",
    get: (id: string) => `/class-subjects/${id}`,
    update: (id: string) => `/class-subjects/${id}`,
    delete: (id: string) => `/class-subjects/${id}`,
    byClass: (classId: string) => `/class-subjects/class/${classId}`,
    byTeacher: (teacherId: string) => `/class-subjects/teacher/${teacherId}`,
  },

  // ==========================================
  // Timetables Module
  // ==========================================
  timetables: {
    list: "/timetables",
    create: "/timetables",
    get: (id: string) => `/timetables/${id}`,
    update: (id: string) => `/timetables/${id}`,
    delete: (id: string) => `/timetables/${id}`,
    byClass: (classId: string) => `/timetables/class/${classId}`,
    byTeacher: (teacherId: string) => `/timetables/teacher/${teacherId}`,
    slots: "/timetables/slots",
    generate: "/timetables/generate",
    conflicts: "/timetables/conflicts",
  },

  // ==========================================
  // Attendance Module
  // ==========================================
  attendance: {
    list: "/attendance",
    create: "/attendance",
    bulkCreate: "/attendance/bulk",
    get: (id: string) => `/attendance/${id}`,
    update: (id: string) => `/attendance/${id}`,
    delete: (id: string) => `/attendance/${id}`,
    byStudent: (studentId: string) => `/attendance/student/${studentId}`,
    byClass: (classId: string) => `/attendance/class/${classId}`,
    byDate: (date: string) => `/attendance/date/${date}`,
    report: "/attendance/report",
    stats: "/attendance/stats",
  },

  // ==========================================
  // Exams Module
  // ==========================================
  exams: {
    list: "/exams",
    create: "/exams",
    get: (id: string) => `/exams/${id}`,
    update: (id: string) => `/exams/${id}`,
    delete: (id: string) => `/exams/${id}`,
    archive: (id: string) => `/exams/${id}/archive`,
    restore: (id: string) => `/exams/${id}/restore`,
    schedule: "/exams/schedule",
    byClass: (classId: string) => `/exams/class/${classId}`,
    bySubject: (subjectId: string) => `/exams/subject/${subjectId}`,
    results: (id: string) => `/exams/${id}/results`,
    publish: (id: string) => `/exams/${id}/publish`,
  },

  // ==========================================
  // Grading Scales Module
  // ==========================================
  gradingScales: {
    list: "/grading-scales",
    create: "/grading-scales",
    get: (id: string) => `/grading-scales/${id}`,
    update: (id: string) => `/grading-scales/${id}`,
    delete: (id: string) => `/grading-scales/${id}`,
    setDefault: (id: string) => `/grading-scales/${id}/set-default`,
    grades: (id: string) => `/grading-scales/${id}/grades`,
  },

  // ==========================================
  // Grades Module
  // ==========================================
  grades: {
    list: "/grades",
    create: "/grades",
    bulkCreate: "/grades/bulk",
    get: (id: string) => `/grades/${id}`,
    update: (id: string) => `/grades/${id}`,
    delete: (id: string) => `/grades/${id}`,
    byStudent: (studentId: string) => `/grades/student/${studentId}`,
    byExam: (examId: string) => `/grades/exam/${examId}`,
    byClass: (classId: string) => `/grades/class/${classId}`,
    reportCard: (studentId: string) => `/grades/report-card/${studentId}`,
    transcript: (studentId: string) => `/grades/transcript/${studentId}`,
    stats: "/grades/stats",
  },

  // ==========================================
  // Homework Module
  // ==========================================
  homework: {
    list: "/homework",
    create: "/homework",
    get: (id: string) => `/homework/${id}`,
    update: (id: string) => `/homework/${id}`,
    delete: (id: string) => `/homework/${id}`,
    byClass: (classId: string) => `/homework/class/${classId}`,
    bySubject: (subjectId: string) => `/homework/subject/${subjectId}`,
    byStudent: (studentId: string) => `/homework/student/${studentId}`,
    submissions: (id: string) => `/homework/${id}/submissions`,
    submit: (id: string) => `/homework/${id}/submit`,
    grade: (id: string, submissionId: string) =>
      `/homework/${id}/submissions/${submissionId}/grade`,
  },

  // ==========================================
  // Fees Module
  // ==========================================
  fees: {
    // Fee Structure
    structures: {
      list: "/fees/structures",
      create: "/fees/structures",
      get: (id: string) => `/fees/structures/${id}`,
      update: (id: string) => `/fees/structures/${id}`,
      delete: (id: string) => `/fees/structures/${id}`,
    },
    // Student Fees
    studentFees: {
      list: "/fees/student-fees",
      create: "/fees/student-fees",
      get: (id: string) => `/fees/student-fees/${id}`,
      byStudent: (studentId: string) => `/fees/student-fees/student/${studentId}`,
      pending: "/fees/student-fees/pending",
    },
    // Payments
    payments: {
      list: "/fees/payments",
      create: "/fees/payments",
      get: (id: string) => `/fees/payments/${id}`,
      byStudent: (studentId: string) => `/fees/payments/student/${studentId}`,
      receipt: (id: string) => `/fees/payments/${id}/receipt`,
    },
    // Scholarships
    scholarships: {
      list: "/fees/scholarships",
      create: "/fees/scholarships",
      get: (id: string) => `/fees/scholarships/${id}`,
      update: (id: string) => `/fees/scholarships/${id}`,
      delete: (id: string) => `/fees/scholarships/${id}`,
    },
    reports: "/fees/reports",
    stats: "/fees/stats",
  },

  // ==========================================
  // Transport Module
  // ==========================================
  transport: {
    // Routes
    routes: {
      list: "/transport/routes",
      create: "/transport/routes",
      get: (id: string) => `/transport/routes/${id}`,
      update: (id: string) => `/transport/routes/${id}`,
      delete: (id: string) => `/transport/routes/${id}`,
      stops: (id: string) => `/transport/routes/${id}/stops`,
    },
    // Vehicles
    vehicles: {
      list: "/transport/vehicles",
      create: "/transport/vehicles",
      get: (id: string) => `/transport/vehicles/${id}`,
      update: (id: string) => `/transport/vehicles/${id}`,
      delete: (id: string) => `/transport/vehicles/${id}`,
    },
    // Student Transport Assignment
    assignments: {
      list: "/transport/assignments",
      create: "/transport/assignments",
      get: (id: string) => `/transport/assignments/${id}`,
      update: (id: string) => `/transport/assignments/${id}`,
      delete: (id: string) => `/transport/assignments/${id}`,
      byStudent: (studentId: string) => `/transport/assignments/student/${studentId}`,
      byRoute: (routeId: string) => `/transport/assignments/route/${routeId}`,
    },
    // Tracking
    tracking: {
      current: "/transport/tracking",
      history: "/transport/tracking/history",
      byVehicle: (vehicleId: string) => `/transport/tracking/vehicle/${vehicleId}`,
    },
  },

  // ==========================================
  // Library Module
  // ==========================================
  library: {
    // Books
    books: {
      list: "/library/books",
      create: "/library/books",
      get: (id: string) => `/library/books/${id}`,
      update: (id: string) => `/library/books/${id}`,
      delete: (id: string) => `/library/books/${id}`,
      search: "/library/books/search",
      byCategory: (categoryId: string) => `/library/books/category/${categoryId}`,
    },
    // Categories
    categories: {
      list: "/library/categories",
      create: "/library/categories",
      get: (id: string) => `/library/categories/${id}`,
      update: (id: string) => `/library/categories/${id}`,
      delete: (id: string) => `/library/categories/${id}`,
    },
    // Borrowings
    borrowings: {
      list: "/library/borrowings",
      create: "/library/borrowings",
      get: (id: string) => `/library/borrowings/${id}`,
      return: (id: string) => `/library/borrowings/${id}/return`,
      renew: (id: string) => `/library/borrowings/${id}/renew`,
      byStudent: (studentId: string) => `/library/borrowings/student/${studentId}`,
      overdue: "/library/borrowings/overdue",
    },
    stats: "/library/stats",
  },

  // ==========================================
  // Medical Module
  // ==========================================
  medical: {
    // Records
    records: {
      list: "/medical/records",
      create: "/medical/records",
      get: (id: string) => `/medical/records/${id}`,
      update: (id: string) => `/medical/records/${id}`,
      delete: (id: string) => `/medical/records/${id}`,
      byStudent: (studentId: string) => `/medical/records/student/${studentId}`,
    },
    // Health Checkups
    checkups: {
      list: "/medical/checkups",
      create: "/medical/checkups",
      get: (id: string) => `/medical/checkups/${id}`,
      update: (id: string) => `/medical/checkups/${id}`,
      schedule: "/medical/checkups/schedule",
    },
    // Incidents
    incidents: {
      list: "/medical/incidents",
      create: "/medical/incidents",
      get: (id: string) => `/medical/incidents/${id}`,
      update: (id: string) => `/medical/incidents/${id}`,
    },
    // Allergies
    allergies: {
      list: "/medical/allergies",
      byStudent: (studentId: string) => `/medical/allergies/student/${studentId}`,
    },
  },

  // ==========================================
  // Events & Calendar Module
  // ==========================================
  events: {
    list: "/events",
    create: "/events",
    get: (id: string) => `/events/${id}`,
    update: (id: string) => `/events/${id}`,
    delete: (id: string) => `/events/${id}`,
    upcoming: "/events/upcoming",
    byMonth: (year: number, month: number) => `/events/month/${year}/${month}`,
    calendar: "/events/calendar",
  },

  // ==========================================
  // Announcements Module
  // ==========================================
  announcements: {
    list: "/announcements",
    create: "/announcements",
    get: (id: string) => `/announcements/${id}`,
    update: (id: string) => `/announcements/${id}`,
    delete: (id: string) => `/announcements/${id}`,
    publish: (id: string) => `/announcements/${id}/publish`,
    byAudience: (audience: string) => `/announcements/audience/${audience}`,
    active: "/announcements/active",
  },

  // ==========================================
  // Notifications Module
  // ==========================================
  notifications: {
    list: "/notifications",
    get: (id: string) => `/notifications/${id}`,
    markRead: (id: string) => `/notifications/${id}/read`,
    markAllRead: "/notifications/read-all",
    unreadCount: "/notifications/unread-count",
    preferences: "/notifications/preferences",
  },

  // ==========================================
  // Messages Module
  // ==========================================
  messages: {
    list: "/messages",
    send: "/messages",
    get: (id: string) => `/messages/${id}`,
    delete: (id: string) => `/messages/${id}`,
    thread: (threadId: string) => `/messages/thread/${threadId}`,
    markRead: (id: string) => `/messages/${id}/read`,
    unreadCount: "/messages/unread-count",
  },

  // ==========================================
  // Dashboard & Analytics
  // ==========================================
  dashboard: {
    overview: "/dashboard",
    stats: "/dashboard/stats",
    charts: "/dashboard/charts",
    recentActivity: "/dashboard/recent-activity",
    // Role-specific dashboards
    admin: "/dashboard/admin",
    teacher: "/dashboard/teacher",
    student: "/dashboard/student",
    parent: "/dashboard/parent",
  },

  // ==========================================
  // Reports Module
  // ==========================================
  reports: {
    students: "/reports/students",
    attendance: "/reports/attendance",
    academic: "/reports/academic",
    financial: "/reports/financial",
    custom: "/reports/custom",
    generate: "/reports/generate",
    export: (reportId: string) => `/reports/${reportId}/export`,
  },

  // ==========================================
  // Settings Module
  // ==========================================
  settings: {
    school: "/settings/school",
    academicYear: "/settings/academic-year",
    departments: "/settings/departments",
    roles: "/settings/roles",
    permissions: "/settings/permissions",
    notifications: "/settings/notifications",
    integrations: "/settings/integrations",
    backup: "/settings/backup",
  },

  // ==========================================
  // Uploads Module
  // ==========================================
  uploads: {
    single: "/uploads/single",
    multiple: "/uploads/multiple",
    image: "/uploads/image",
    document: "/uploads/document",
    delete: (id: string) => `/uploads/${id}`,
    get: (id: string) => `/uploads/${id}`,
  },

  // ==========================================
  // Super Admin (Platform Level)
  // ==========================================
  superAdmin: {
    schools: {
      list: "/super-admin/schools",
      create: "/super-admin/schools",
      get: (id: string) => `/super-admin/schools/${id}`,
      approve: (id: string) => `/super-admin/schools/${id}/approve`,
      suspend: (id: string) => `/super-admin/schools/${id}/suspend`,
      delete: (id: string) => `/super-admin/schools/${id}`,
    },
    users: {
      list: "/super-admin/users",
      create: "/super-admin/users",
      get: (id: string) => `/super-admin/users/${id}`,
      update: (id: string) => `/super-admin/users/${id}`,
      delete: (id: string) => `/super-admin/users/${id}`,
    },
    subscriptions: {
      plans: "/super-admin/subscriptions/plans",
      list: "/super-admin/subscriptions",
      get: (id: string) => `/super-admin/subscriptions/${id}`,
      update: (id: string) => `/super-admin/subscriptions/${id}`,
    },
    analytics: {
      overview: "/super-admin/analytics",
      revenue: "/super-admin/analytics/revenue",
      growth: "/super-admin/analytics/growth",
      usage: "/super-admin/analytics/usage",
    },
    support: {
      tickets: "/super-admin/support/tickets",
      get: (id: string) => `/super-admin/support/tickets/${id}`,
      respond: (id: string) => `/super-admin/support/tickets/${id}/respond`,
      close: (id: string) => `/super-admin/support/tickets/${id}/close`,
    },
    auditLogs: "/super-admin/audit-logs",
    systemHealth: "/super-admin/system-health",
    settings: {
      general: "/super-admin/settings/general",
      features: "/super-admin/settings/features",
      security: "/super-admin/settings/security",
      emailTemplates: "/super-admin/settings/email-templates",
    },
  },
} as const;

// ============================================
// API Response Types
// ============================================

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface ApiError {
  success: false;
  message: string;
  errors?: Record<string, string[]>;
  statusCode: number;
  error?: string;
}

// ============================================
// Query Parameters Types
// ============================================

export interface PaginationParams {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export interface SearchParams extends PaginationParams {
  search?: string;
  filters?: Record<string, string | number | boolean>;
}

export interface DateRangeParams {
  startDate?: string;
  endDate?: string;
}

// ============================================
// Helper Functions
// ============================================

/**
 * Build query string from params object
 */
export function buildQueryString(
  params: Record<string, string | number | boolean | undefined>
): string {
  const filtered = Object.entries(params).filter(
    ([, value]) => value !== undefined && value !== ""
  );
  if (filtered.length === 0) return "";
  return "?" + new URLSearchParams(filtered.map(([k, v]) => [k, String(v)])).toString();
}

/**
 * Build full URL with query params
 */
export function buildUrl(
  endpoint: string,
  params?: Record<string, string | number | boolean | undefined>
): string {
  const base = `${API_BASE_URL}${endpoint}`;
  return params ? `${base}${buildQueryString(params)}` : base;
}
