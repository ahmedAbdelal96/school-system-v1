/**
 * API Configuration - Based on Backend Routes
 * تكوين الـ API بناءً على routes الـ backend الفعلية
 *
 * ⚠️ هذا الملف يعكس الـ backend endpoints الحقيقية من NestJS
 * Backend: http://localhost:4000/api/v1
 * Swagger: http://localhost:4000/api/docs
 */

export const API_CONFIG = {
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1",
  timeout: 30000, // 30 seconds
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
} as const;

export const TOKEN_CONFIG = {
  ACCESS_TOKEN_KEY: "school_access_token",
  REFRESH_TOKEN_KEY: "school_refresh_token",
  TENANT_ID_KEY: "school_tenant_id",
  USER_KEY: "school_user",
  USER_ROLE_KEY: "school_user_role",
  ACCESS_TOKEN_EXPIRY: Number(process.env.NEXT_PUBLIC_TOKEN_EXPIRY_DAYS) || 7,
  REFRESH_TOKEN_EXPIRY:
    Number(process.env.NEXT_PUBLIC_REFRESH_TOKEN_EXPIRY_DAYS) || 30,
} as const;

/**
 * API Endpoints - Matching Backend Routes Exactly
 * Based on: NestJS backend startup logs showing all mapped routes
 */
export const API_ENDPOINTS = {
  // ==================== Auth ====================
  // AuthController {/api/v1/auth}
  auth: {
    register: "/auth/register", // POST
    login: "/auth/login", // POST
    refresh: "/auth/refresh", // POST
    logout: "/auth/logout", // POST
    logoutAll: "/auth/logout-all", // POST
    forgotPassword: "/auth/forgot-password", // POST
    resetPassword: "/auth/reset-password", // POST
    me: "/auth/me", // GET
    changePassword: "/auth/change-password", // POST
    sendVerificationEmail: "/auth/send-verification-email", // POST
    verifyEmail: "/auth/verify-email", // POST
    sessions: "/auth/sessions", // GET
    revokeSession: (sessionId: string) => `/auth/sessions/${sessionId}`, // DELETE
    loginHistory: "/auth/login-history", // GET
  },

  // ==================== Tenants ====================
  // TenantsController {/api/v1/tenants}
  tenants: {
    me: "/tenants/me", // GET, PATCH, DELETE
    branding: "/tenants/me/branding", // PATCH
    logo: "/tenants/me/logo", // PATCH, DELETE
    cover: "/tenants/me/cover", // PATCH, DELETE
    settings: "/tenants/me/settings", // GET, PATCH
    businessHours: "/tenants/me/business-hours", // GET, PATCH
    subscription: "/tenants/me/subscription", // GET
    metrics: "/tenants/me/metrics", // GET
    // Admin only
    list: "/tenants", // GET
    get: (id: string) => `/tenants/${id}`, // GET
    updateSubscription: (id: string) => `/tenants/${id}/subscription`, // PATCH
    delete: (id: string) => `/tenants/${id}`, // DELETE
  },

  // ==================== Staff ====================
  // StaffController {/api/v1/staff}
  staff: {
    create: "/staff", // POST
    list: "/staff", // GET
    performance: "/staff/performance", // GET (all staff performance)
    get: (id: string) => `/staff/${id}`, // GET
    update: (id: string) => `/staff/${id}`, // PATCH
    delete: (id: string) => `/staff/${id}`, // DELETE
    availability: (id: string) => `/staff/${id}/availability`, // PUT
    uploadAvatar: (id: string) => `/staff/${id}/avatar`, // PATCH
    deleteAvatar: (id: string) => `/staff/${id}/avatar`, // DELETE
  },

  // ==================== Users ====================
  // UsersController {/api/v1/users}
  users: {
    create: "/users", // POST
    list: "/users", // GET
    stats: "/users/stats", // GET
    get: (id: string) => `/users/${id}`, // GET
    update: (id: string) => `/users/${id}`, // PATCH
    updateStatus: (id: string) => `/users/${id}/status`, // PATCH
    updateRole: (id: string) => `/users/${id}/role`, // PATCH
    changePassword: (id: string) => `/users/${id}/change-password`, // PATCH
    uploadAvatar: (id: string) => `/users/${id}/avatar`, // POST
    delete: (id: string) => `/users/${id}`, // DELETE
  },

  // ==================== Academic ====================
  // Academic Controllers {/api/v1/...}
  academic: {
    // Grade Levels
    gradeLevels: {
      create: "/grade-levels", // POST
      list: "/grade-levels", // GET
      get: (id: string) => `/grade-levels/${id}`, // GET
      update: (id: string) => `/grade-levels/${id}`, // PATCH
      delete: (id: string) => `/grade-levels/${id}`, // DELETE
      reorder: "/grade-levels/reorder", // POST
    },
    // Classes
    classes: {
      create: "/classes", // POST
      list: "/classes", // GET
      get: (id: string) => `/classes/${id}`, // GET
      update: (id: string) => `/classes/${id}`, // PATCH
      delete: (id: string) => `/classes/${id}`, // DELETE
      restore: (id: string) => `/classes/${id}/restore`, // POST
      findBySchool: (schoolId: string) => `/classes/school/${schoolId}`, // GET
      findByGradeLevel: (gradeLevelId: string) => `/classes/grade-level/${gradeLevelId}`, // GET
      checkCapacity: (id: string) => `/classes/${id}/capacity`, // GET
    },
  },

  // ==================== Services ====================
  // ServicesController {/api/v1/services}
  services: {
    create: "/services", // POST
    list: "/services", // GET
    stats: "/services/stats", // GET
    categories: "/services/categories", // GET
    getCategory: (id: string) => `/services/categories/${id}`, // GET
    get: (id: string) => `/services/${id}`, // GET
    pricing: (id: string) => `/services/${id}/pricing`, // GET
    addons: (serviceId: string) => `/services/${serviceId}/addons`, // GET
    staffForService: (serviceId: string) => `/services/${serviceId}/staff`, // GET
    update: (id: string) => `/services/${id}`, // PATCH
    updateDiscount: (id: string) => `/services/${id}/discount`, // PATCH
    removeDiscount: (id: string) => `/services/${id}/discount`, // DELETE
    delete: (id: string) => `/services/${id}`, // DELETE
    uploadImage: (id: string) => `/services/${id}/image`, // PATCH
    deleteImage: (id: string) => `/services/${id}/image`, // DELETE
  },

  // ==================== Clients ====================
  // ClientsController {/api/v1/clients}
  clients: {
    create: "/clients", // POST
    list: "/clients", // GET
    stats: "/clients/stats", // GET
    get: (id: string) => `/clients/${id}`, // GET
    update: (id: string) => `/clients/${id}`, // PATCH
    updateRating: (id: string) => `/clients/${id}/rating`, // PATCH
    addNote: (id: string) => `/clients/${id}/notes`, // POST
    getNotes: (id: string) => `/clients/${id}/notes`, // GET
    addPoints: (id: string) => `/clients/${id}/points/add`, // POST
    redeemPoints: (id: string) => `/clients/${id}/points/redeem`, // POST
    recordPayment: (id: string) => `/clients/${id}/payment`, // POST
    pointsHistory: (id: string) => `/clients/${id}/points/history`, // GET
    generateReferralCode: (id: string) => `/clients/${id}/referral-code`, // POST
    getReferrals: (id: string) => `/clients/${id}/referrals`, // GET
    delete: (id: string) => `/clients/${id}`, // DELETE
    // Client Auth (OTP)
    sendAuthToken: "/clients/auth/send-token", // POST
    verifyAuthToken: "/clients/auth/verify-token", // POST
    // Client Portal
    myProfile: "/clients/me", // GET
    myBookings: "/clients/me/bookings", // GET
    clientLogout: "/clients/me/logout", // POST
  },

  // ==================== Bookings ====================
  // BookingsController {/api/v1/bookings}
  bookings: {
    create: "/bookings", // POST
    createGuest: "/bookings/guest", // POST
    list: "/bookings", // GET
    stats: "/bookings/stats", // GET
    availableSlots: "/bookings/available-slots", // GET
    get: (id: string) => `/bookings/${id}`, // GET
    update: (id: string) => `/bookings/${id}`, // PATCH
    confirm: (id: string) => `/bookings/${id}/confirm`, // PATCH
    start: (id: string) => `/bookings/${id}/start`, // PATCH
    complete: (id: string) => `/bookings/${id}/complete`, // PATCH
    addAddOn: (id: string) => `/bookings/${id}/add-ons`, // POST
    removeAddOn: (id: string, addOnId: string) =>
      `/bookings/${id}/add-ons/${addOnId}`, // DELETE
    recordPayment: (id: string) => `/bookings/${id}/payments`, // POST
    getInvoice: (id: string) => `/bookings/${id}/invoice`, // GET
    printInvoice: (id: string) => `/bookings/${id}/invoice/print`, // POST
    delete: (id: string) => `/bookings/${id}`, // DELETE (cancel)
    noShow: (id: string) => `/bookings/${id}/no-show`, // PATCH
    // Client's own bookings
    myBookings: "/bookings/my/bookings", // GET
    myBookingDetails: (id: string) => `/bookings/my/bookings/${id}`, // GET
    cancelMyBooking: (id: string) => `/bookings/my/bookings/${id}`, // DELETE
  },

  // ==================== Calendar ====================
  // CalendarController {/api/v1/calendar}
  calendar: {
    day: "/calendar/day", // GET
    week: "/calendar/week", // GET
    month: "/calendar/month", // GET
    agenda: "/calendar/agenda", // GET
    bookings: "/calendar/bookings", // GET
  },

  // ==================== Notifications ====================
  // NotificationsController {/api/v1/notifications}
  notifications: {
    send: "/notifications/send", // POST
    list: "/notifications", // GET
    get: (id: string) => `/notifications/${id}`, // GET
    stats: "/notifications/stats/summary", // GET
    // Templates
    templatesList: "/notifications/templates/list", // GET
    getTemplate: (type: string) => `/notifications/templates/${type}`, // GET
    updateTemplate: (type: string) => `/notifications/templates/${type}`, // PUT
    resetTemplate: (type: string) => `/notifications/templates/${type}/reset`, // POST
    // Settings
    getSettings: "/notifications/settings/get", // GET
    updateSettings: "/notifications/settings/update", // PUT
    // Test
    test: "/notifications/test", // POST
  },

  // ==================== Accounting ====================
  accounting: {
    // InvoicesController {/api/v1/accounting/invoices}
    invoices: {
      create: "/accounting/invoices", // POST
      list: "/accounting/invoices", // GET
      get: (id: string) => `/accounting/invoices/${id}`, // GET
      pay: (id: string) => `/accounting/invoices/${id}/pay`, // POST
      void: (id: string) => `/accounting/invoices/${id}/void`, // POST
      issue: (id: string) => `/accounting/invoices/${id}/issue`, // POST
      fromBooking: (bookingId: string) =>
        `/accounting/invoices/from-booking/${bookingId}`, // POST
    },
    // ExpensesController {/api/v1/accounting/expenses}
    expenses: {
      create: "/accounting/expenses", // POST
      list: "/accounting/expenses", // GET
      get: (id: string) => `/accounting/expenses/${id}`, // GET
      update: (id: string) => `/accounting/expenses/${id}`, // PATCH
      delete: (id: string) => `/accounting/expenses/${id}`, // DELETE
      // Categories
      categories: "/accounting/expenses/categories", // GET, POST
      updateCategory: (id: string) => `/accounting/expenses/categories/${id}`, // PATCH
      deleteCategory: (id: string) => `/accounting/expenses/categories/${id}`, // DELETE
    },
    // ReportsController {/api/v1/accounting/reports}
    reports: {
      profitLoss: "/accounting/reports/profit-loss", // GET
      dailySummary: "/accounting/reports/daily-summary", // GET
      dailyClose: "/accounting/reports/daily-close", // POST
      dailyCloses: "/accounting/reports/daily-closes", // GET
      cashFlow: "/accounting/reports/cash-flow", // GET
      revenueByStaff: "/accounting/reports/revenue-by-staff", // GET
      expensesByCategory: "/accounting/reports/expenses-by-category", // GET
      overdueInvoices: "/accounting/reports/overdue-invoices", // GET
      periodComparison: "/accounting/reports/period-comparison", // GET
    },
    // DashboardController {/api/v1/accounting/dashboard}
    dashboard: {
      quick: "/accounting/dashboard/quick", // GET
      owner: "/accounting/dashboard/owner", // GET
    },
  },

  // ==================== Public Booking ====================
  // PublicBookingController {/api/v1/public/booking}
  publicBooking: {
    info: (slug: string) => `/public/booking/${slug}/info`, // GET
    services: (slug: string) => `/public/booking/${slug}/services`, // GET
    bundles: (slug: string) => `/public/booking/${slug}/bundles`, // GET
    offers: (slug: string) => `/public/booking/${slug}/offers`, // GET
    availability: (slug: string) => `/public/booking/${slug}/availability`, // POST
    book: (slug: string) => `/public/booking/${slug}/bookings`, // POST
    getBooking: (slug: string, bookingId: string) =>
      `/public/booking/${slug}/bookings/${bookingId}`, // GET
  },

  // ==================== Settings ====================
  // SettingsController {/api/v1/settings}
  settings: {
    getAll: "/settings", // GET
    getCategory: (category: string) => `/settings/${category}`, // GET
    updateGeneral: "/settings/general", // PATCH
    updateBranding: "/settings/branding", // PATCH
    uploadLogo: "/settings/branding/logo", // PATCH
    uploadCover: "/settings/branding/cover", // PATCH
    deleteLogo: "/settings/branding/logo", // DELETE
    deleteCover: "/settings/branding/cover", // DELETE
    updateBusinessHours: "/settings/business-hours", // PATCH
    updateBooking: "/settings/booking", // PATCH
    updateNotification: "/settings/notification", // PATCH
    updateLoyalty: "/settings/loyalty", // PATCH
    resetCategory: (category: string) => `/settings/${category}/reset`, // POST
  },

  // ==================== Reviews ====================
  // ReviewsController {/api/v1/reviews}
  reviews: {
    create: "/reviews", // POST
    publicList: "/reviews/public", // GET
    list: "/reviews", // GET
    stats: "/reviews/stats", // GET
    get: (id: string) => `/reviews/${id}`, // GET
    respond: (id: string) => `/reviews/${id}/respond`, // POST
    deleteResponse: (id: string) => `/reviews/${id}/response`, // DELETE
  },

  // ==================== Loyalty ====================
  // LoyaltyController {/api/v1/loyalty}
  loyalty: {
    // Rewards CRUD
    createReward: "/loyalty/rewards", // POST
    listRewards: "/loyalty/rewards", // GET
    getReward: (id: string) => `/loyalty/rewards/${id}`, // GET
    updateReward: (id: string) => `/loyalty/rewards/${id}`, // PATCH
    deleteReward: (id: string) => `/loyalty/rewards/${id}`, // DELETE
    // Redeem
    redeem: "/loyalty/redeem", // POST
    // Settings
    getSettings: "/loyalty/settings", // GET
    updateSettings: "/loyalty/settings", // PATCH
    // Stats
    stats: "/loyalty/stats", // GET
  },

  // ==================== Complaints ====================
  // ComplaintsController {/api/v1/complaints}
  complaints: {
    categories: "/complaints/categories", // GET
    create: "/complaints", // POST
    myList: "/complaints/my", // GET
    myGet: (id: string) => `/complaints/my/${id}`, // GET
    managementList: "/complaints", // GET
    managementGet: (id: string) => `/complaints/${id}`, // GET
    changeStatus: (id: string) => `/complaints/${id}/status`, // PATCH
    addResponse: (id: string) => `/complaints/${id}/responses`, // POST
    addInternalNote: (id: string) => `/complaints/${id}/internal-notes`, // POST
  },

  // ==================== Operational Requests ====================
  operationalRequests: {
    parentList: "/requests/parent",
    parentGet: (id: string) => `/requests/parent/${id}`,
    parentAbsence: "/requests/parent/absence",
    parentEarlyLeave: "/requests/parent/early-leave",
    parentCancel: (id: string) => `/requests/parent/${id}/cancel`,
    staffList: "/requests/staff",
    staffGet: (id: string) => `/requests/staff/${id}`,
    staffCreate: "/requests/staff",
    staffCancel: (id: string) => `/requests/staff/${id}/cancel`,
    managementList: "/requests/management",
    managementGet: (id: string) => `/requests/management/${id}`,
    approve: (id: string) => `/requests/management/${id}/approve`,
    reject: (id: string) => `/requests/management/${id}/reject`,
  },

  // ==================== Partner Management ====================
  // PartnerManagementController {/api/v1/partners}
  partnerManagement: {
    partnersList: "/partners", // GET
    createPartner: "/partners", // POST
    getPartner: (id: string) => `/partners/${id}`, // GET
    updatePartner: (id: string) => `/partners/${id}`, // PATCH
    submitPartner: (id: string) => `/partners/${id}/submit`, // POST
    approvePartner: (id: string) => `/partners/${id}/approve`, // POST
    activatePartner: (id: string) => `/partners/${id}/activate`, // POST
    suspendPartner: (id: string) => `/partners/${id}/suspend`, // POST
    closePartner: (id: string) => `/partners/${id}/close`, // POST
    partnerHistory: (id: string) => `/partners/${id}/history`, // GET
    partnerDocuments: (id: string) => `/partners/${id}/documents`, // GET
    addPartnerDocument: (id: string) => `/partners/${id}/documents`, // POST
    removePartnerDocument: (id: string, docId: string) => `/partners/${id}/documents/${docId}`, // DELETE
    partnerOffers: (partnerId: string) => `/partners/${partnerId}/offers`, // GET
    createOffer: (partnerId: string) => `/partners/${partnerId}/offers`, // POST
    getOffer: (id: string) => `/partner-offers/${id}`, // GET
    updateOffer: (id: string) => `/partner-offers/${id}`, // PATCH
    submitOffer: (id: string) => `/partner-offers/${id}/submit`, // POST
    approveOffer: (id: string) => `/partner-offers/${id}/approve`, // POST
    activateOffer: (id: string) => `/partner-offers/${id}/activate`, // POST
    suspendOffer: (id: string) => `/partner-offers/${id}/suspend`, // POST
    availableOffers: "/offers/available", // GET
    validateRedemption: (offerId: string) => `/partner-offers/${offerId}/redemptions/validate`, // POST
    redeemOffer: (offerId: string) => `/partner-offers/${offerId}/redemptions`, // POST
    redemptionsList: "/partner-redemptions", // GET
    getRedemption: (id: string) => `/partner-redemptions/${id}`, // GET
    reverseRedemption: (id: string) => `/partner-redemptions/${id}/reverse`, // POST
    settlementsList: "/partner-settlements", // GET
    calculateSettlement: "/partner-settlements/calculate", // POST
    getSettlement: (id: string) => `/partner-settlements/${id}`, // GET
    approveSettlement: (id: string) => `/partner-settlements/${id}/approve`, // POST
    paySettlement: (id: string) => `/partner-settlements/${id}/pay`, // POST
    reverseSettlement: (id: string) => `/partner-settlements/${id}/reverse`, // POST
  },
} as const;
